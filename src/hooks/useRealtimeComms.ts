import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatChannel, ChatMessage, UserAccount } from '../types';
import { api, getAuthToken } from '../services/api';

export interface ActiveWebRTCCall {
  callId: string;
  type: 'audio' | 'video';
  direction: 'outgoing' | 'incoming';
  channelId: string;
  targetUserId?: string;
  participantName: string;
  participantRole: string;
  status: 'calling' | 'ringing' | 'connecting' | 'connected' | 'unavailable' | 'rejected' | 'ended';
  statusDetail?: string;
  duration: number;
  isMuted: boolean;
  isSpeakerOn: boolean;
  isVideoEnabled: boolean;
}

export interface IncomingCallOffer {
  callId: string;
  channelId: string;
  fromUserId: string;
  fromUserName: string;
  fromUserRole: string;
  callType: 'audio' | 'video';
  sdp: RTCSessionDescriptionInit;
}

interface UseRealtimeCommsOptions {
  currentUser: UserAccount | null;
  onMessageReceived: (msg: ChatMessage) => void;
  onChannelCreated: (channel: ChatChannel) => void;
  onDataChanged: (entity: string, action: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useRealtimeComms({
  currentUser,
  onMessageReceived,
  onChannelCreated,
  onDataChanged,
}: UseRealtimeCommsOptions) {
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [activeCall, setActiveCall] = useState<ActiveWebRTCCall | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallOffer | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const callTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeCallRef = useRef<ActiveWebRTCCall | null>(null);
  const incomingCallRef = useRef<IncomingCallOffer | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const callbacksRef = useRef({ onMessageReceived, onChannelCreated, onDataChanged });
  callbacksRef.current = { onMessageReceived, onChannelCreated, onDataChanged };

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const cleanupCallMedia = useCallback(() => {
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore close errors
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingIceCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
  }, []);

  const startCallTimer = useCallback(() => {
    if (callTimerRef.current) return;
    callTimerRef.current = setInterval(() => {
      setActiveCall((prev) => (prev ? { ...prev, duration: prev.duration + 1 } : null));
    }, 1000);
  }, []);

  const logCallRecord = useCallback(
    async (call: ActiveWebRTCCall, status: 'abouti' | 'manque' | 'rejete') => {
      if (!currentUser) return;
      const now = new Date();
      const msg: Partial<ChatMessage> = {
        id: `msg-call-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        channelId: call.channelId,
        type: 'call_log',
        callInfo: {
          type: call.type,
          duration: call.duration,
          status,
        },
        timestamp: now.toISOString(),
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      };
      const sentViaWs = sendWs({ type: 'chat:send', message: msg });
      if (!sentViaWs) {
        try {
          const res = await api.sendChatMessage(msg);
          callbacksRef.current.onMessageReceived(res.message);
        } catch (err) {
          console.error('Failed to persist call log:', err);
        }
      }
    },
    [currentUser, sendWs]
  );

  const createPeerConnection = useCallback(
    (callId: string, channelId: string, targetUserId?: string) => {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      const remote = new MediaStream();
      remoteStreamRef.current = remote;
      setRemoteStream(remote);

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remote.addTrack(track);
        });
        if (!event.streams[0] && event.track) {
          remote.addTrack(event.track);
        }
        setRemoteStream(new MediaStream(remote.getTracks()));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'webrtc:ice',
            callId,
            channelId,
            targetUserId: targetUserId || '',
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') {
          setActiveCall((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'connected',
                  statusDetail: 'Communication peer-to-peer active',
                }
              : null
          );
          startCallTimer();
        } else if (state === 'failed' || state === 'disconnected') {
          setActiveCall((prev) =>
            prev && prev.status !== 'ended'
              ? { ...prev, statusDetail: 'Qualité réseau dégradée / reconnexion...' }
              : prev
          );
        }
      };

      return pc;
    },
    [sendWs, startCallTimer]
  );

  const acquireUserMedia = async (type: 'audio' | 'video'): Promise<MediaStream | null> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: type === 'video' ? { facingMode: 'user' } : false,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      console.warn('Media access failed:', err);
      return null;
    }
  };

  // Start outgoing WebRTC call
  const startCall = useCallback(
    async (
      type: 'audio' | 'video',
      channelId: string,
      participantName: string,
      participantRole: string,
      targetUserId?: string
    ) => {
      if (!currentUser) return;
      if (activeCallRef.current) return;

      const callId = `call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const initialCall: ActiveWebRTCCall = {
        callId,
        type,
        direction: 'outgoing',
        channelId,
        targetUserId,
        participantName,
        participantRole,
        status: 'calling',
        statusDetail: 'Initialisation média & signalisation...',
        duration: 0,
        isMuted: false,
        isSpeakerOn: true,
        isVideoEnabled: type === 'video',
      };
      setActiveCall(initialCall);

      if (wsRef.current?.readyState !== WebSocket.OPEN) {
        setActiveCall((prev) =>
          prev
            ? {
                ...prev,
                status: 'unavailable',
                statusDetail: 'Serveur temps réel déconnecté. Reconnexion en cours...',
              }
            : null
        );
        return;
      }

      const stream = await acquireUserMedia(type);
      if (!stream) {
        setActiveCall((prev) =>
          prev
            ? {
                ...prev,
                status: 'unavailable',
                statusDetail: 'Accès microphone/caméra refusé ou matériel indisponible.',
              }
            : null
        );
        return;
      }

      const pc = createPeerConnection(callId, channelId, targetUserId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      sendWs({
        type: 'webrtc:offer',
        callId,
        channelId,
        targetUserId: targetUserId || '',
        callType: type,
        sdp: offer,
      });

      setActiveCall((prev) =>
        prev
          ? {
              ...prev,
              status: 'ringing',
              statusDetail: 'Appel en cours... En attente de réponse',
            }
          : null
      );
    },
    [createPeerConnection, currentUser, sendWs]
  );

  // Accept incoming WebRTC offer
  const acceptIncomingCall = useCallback(async () => {
    const offer = incomingCallRef.current;
    if (!offer || !currentUser) return;

    setIncomingCall(null);
    const callState: ActiveWebRTCCall = {
      callId: offer.callId,
      type: offer.callType,
      direction: 'incoming',
      channelId: offer.channelId,
      targetUserId: offer.fromUserId,
      participantName: offer.fromUserName,
      participantRole: offer.fromUserRole,
      status: 'connecting',
      statusDetail: 'Connexion audio WebRTC...',
      duration: 0,
      isMuted: false,
      isSpeakerOn: true,
      isVideoEnabled: offer.callType === 'video',
    };
    setActiveCall(callState);

    const stream = await acquireUserMedia(offer.callType);
    if (!stream) {
      sendWs({
        type: 'webrtc:reject',
        callId: offer.callId,
        channelId: offer.channelId,
        targetUserId: offer.fromUserId,
        reason: 'Microphone indisponible côté destinataire.',
      });
      cleanupCallMedia();
      setActiveCall(null);
      return;
    }

    const pc = createPeerConnection(offer.callId, offer.channelId, offer.fromUserId);
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    await pc.setRemoteDescription(new RTCSessionDescription(offer.sdp));
    for (const candidate of pendingIceCandidatesRef.current) {
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
    }
    pendingIceCandidatesRef.current = [];

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    sendWs({
      type: 'webrtc:answer',
      callId: offer.callId,
      channelId: offer.channelId,
      targetUserId: offer.fromUserId,
      sdp: answer,
    });
  }, [cleanupCallMedia, createPeerConnection, currentUser, sendWs]);

  const rejectIncomingCall = useCallback(() => {
    const offer = incomingCallRef.current;
    if (!offer) return;
    sendWs({
      type: 'webrtc:reject',
      callId: offer.callId,
      channelId: offer.channelId,
      targetUserId: offer.fromUserId,
      reason: 'Appel décliné par le destinataire.',
    });
    setIncomingCall(null);
  }, [sendWs]);

  const endCall = useCallback(async () => {
    const call = activeCallRef.current;
    if (call) {
      if (call.status !== 'unavailable' && call.status !== 'rejected') {
        sendWs({
          type: 'webrtc:hangup',
          callId: call.callId,
          channelId: call.channelId,
          targetUserId: call.targetUserId || '',
        });
      }
      if (call.direction === 'outgoing') {
        const logStatus =
          call.status === 'connected' ? 'abouti' : call.status === 'rejected' ? 'rejete' : 'manque';
        await logCallRecord(call, logStatus);
      }
    }
    cleanupCallMedia();
    setActiveCall(null);
  }, [cleanupCallMedia, logCallRecord, sendWs]);

  const toggleMute = useCallback(() => {
    setActiveCall((prev) => {
      if (!prev) return null;
      const nextMute = !prev.isMuted;
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !nextMute;
        });
      }
      return { ...prev, isMuted: nextMute };
    });
  }, []);

  const toggleSpeaker = useCallback(() => {
    setActiveCall((prev) => (prev ? { ...prev, isSpeakerOn: !prev.isSpeakerOn } : null));
  }, []);

  const toggleVideo = useCallback(() => {
    setActiveCall((prev) => {
      if (!prev) return null;
      const nextVideo = !prev.isVideoEnabled;
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = nextVideo;
        });
      }
      return { ...prev, isVideoEnabled: nextVideo };
    });
  }, []);

  const sendChatMessage = useCallback(
    async (msg: Partial<ChatMessage>): Promise<ChatMessage | null> => {
      const id = msg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const payload = { ...msg, id };
      const sentViaWs = sendWs({ type: 'chat:send', message: payload });
      if (sentViaWs) {
        return null;
      }
      const res = await api.sendChatMessage(payload);
      callbacksRef.current.onMessageReceived(res.message);
      return res.message;
    },
    [sendWs]
  );

  // Connect & maintain WebSocket while authenticated
  useEffect(() => {
    if (!currentUser) {
      cleanupCallMedia();
      setActiveCall(null);
      setIncomingCall(null);
      setOnlineUserIds([]);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsStatus('disconnected');
      return;
    }

    let isDisposed = false;

    const connect = () => {
      if (isDisposed) return;
      setWsStatus('connecting');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = getAuthToken();
      const wsUrl = `${proto}//${window.location.host}/ws${token ? `?token=${encodeURIComponent(token)}` : ''}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isDisposed) return;
        setWsStatus('connected');
      };

      ws.onmessage = async (event) => {
        if (isDisposed) return;
        try {
          const data = JSON.parse(event.data);
          if (!data || typeof data.type !== 'string') return;

          if (data.type === 'connected' || data.type === 'presence:update') {
            if (Array.isArray(data.onlineUserIds)) {
              setOnlineUserIds(data.onlineUserIds);
            }
            return;
          }

          if (data.type === 'chat:message' && data.message) {
            callbacksRef.current.onMessageReceived(data.message as ChatMessage);
            return;
          }

          if (data.type === 'channel:created' && data.channel) {
            callbacksRef.current.onChannelCreated(data.channel as ChatChannel);
            return;
          }

          if (data.type === 'data:changed') {
            callbacksRef.current.onDataChanged(data.entity || 'all', data.action || 'updated');
            return;
          }

          // WebRTC Signaling Events
          if (data.type === 'webrtc:offer') {
            if (activeCallRef.current || incomingCallRef.current) {
              sendWs({
                type: 'webrtc:reject',
                callId: data.callId,
                channelId: data.channelId,
                targetUserId: data.fromUserId,
                reason: 'Le destinataire est déjà en communication.',
              });
              return;
            }
            setIncomingCall({
              callId: data.callId,
              channelId: data.channelId,
              fromUserId: data.fromUserId,
              fromUserName: data.fromUserName,
              fromUserRole: data.fromUserRole,
              callType: data.callType || 'audio',
              sdp: data.sdp,
            });
            return;
          }

          if (data.type === 'webrtc:answer') {
            const call = activeCallRef.current;
            if (call && call.callId === data.callId && pcRef.current) {
              setActiveCall((prev) =>
                prev
                  ? {
                      ...prev,
                      targetUserId: data.fromUserId || prev.targetUserId,
                      status: 'connecting',
                      statusDetail: 'Réponse reçue, établissement audio/vidéo...',
                    }
                  : null
              );
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.sdp));
              for (const candidate of pendingIceCandidatesRef.current) {
                await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
              }
              pendingIceCandidatesRef.current = [];
            }
            return;
          }

          if (data.type === 'webrtc:ice' && data.candidate) {
            if (pcRef.current && pcRef.current.remoteDescription) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
            } else {
              pendingIceCandidatesRef.current.push(data.candidate);
            }
            return;
          }

          if (data.type === 'webrtc:unavailable') {
            const call = activeCallRef.current;
            if (call && call.callId === data.callId) {
              setActiveCall((prev) =>
                prev
                  ? {
                      ...prev,
                      status: 'unavailable',
                      statusDetail: data.reason || 'Destinataire hors ligne.',
                    }
                  : null
              );
            }
            return;
          }

          if (data.type === 'webrtc:reject') {
            const call = activeCallRef.current;
            if (call && call.callId === data.callId) {
              setActiveCall((prev) =>
                prev
                  ? {
                      ...prev,
                      status: 'rejected',
                      statusDetail: data.reason || 'Appel refusé.',
                    }
                  : null
              );
            }
            return;
          }

          if (data.type === 'webrtc:hangup') {
            const inc = incomingCallRef.current;
            if (inc && inc.callId === data.callId) {
              setIncomingCall(null);
            }
            const call = activeCallRef.current;
            if (call && call.callId === data.callId) {
              if (call.direction === 'outgoing' && call.status === 'connected') {
                await logCallRecord(call, 'abouti');
              }
              cleanupCallMedia();
              setActiveCall(null);
            }
          }
        } catch (err) {
          console.error('WS client message error:', err);
        }
      };

      ws.onclose = () => {
        if (isDisposed) return;
        setWsStatus('disconnected');
        reconnectTimerRef.current = setTimeout(connect, 2500);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    const pingInterval = setInterval(() => {
      sendWs({ type: 'ping' });
    }, 25000);

    return () => {
      isDisposed = true;
      clearInterval(pingInterval);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      cleanupCallMedia();
    };
  }, [cleanupCallMedia, currentUser?.id, logCallRecord, sendWs]);

  return {
    wsStatus,
    onlineUserIds,
    activeCall,
    incomingCall,
    localStream,
    remoteStream,
    sendChatMessage,
    startCall,
    acceptIncomingCall,
    rejectIncomingCall,
    endCall,
    toggleMute,
    toggleSpeaker,
    toggleVideo,
  };
}
