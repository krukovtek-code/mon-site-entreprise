import { Client, Invoice, Quote, Transaction, CompanySettings, InvoiceItem } from '../types';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';

// Helper to make Google API requests
async function googleFetch(url: string, token: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('Content-Type', 'application/json');

  const response = await fetch(url, { ...options, headers });
  
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('UNAUTHORIZED');
    }
    const errorText = await response.text();
    throw new Error(`Google API Error: ${response.status} - ${errorText}`);
  }
  
  return response.json();
}

// 1. Find the Spreadsheet in Drive
export async function findSpreadsheet(token: string): Promise<string | null> {
  const query = encodeURIComponent("name = 'Gestion Entreprise Individuelle - SoloBiz' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false");
  const url = `${DRIVE_API_BASE}/files?q=${query}&fields=files(id,name)`;
  const result = await googleFetch(url, token);
  
  if (result.files && result.files.length > 0) {
    return result.files[0].id;
  }
  return null;
}

// 2. Create the Spreadsheet with default tabs & headers
export async function createDefaultSpreadsheet(token: string): Promise<string> {
  const url = `${SHEETS_API_BASE}`;
  const body = {
    properties: {
      title: 'Gestion Entreprise Individuelle - SoloBiz',
    },
    sheets: [
      { properties: { title: 'Configuration' } },
      { properties: { title: 'Clients' } },
      { properties: { title: 'Factures' } },
      { properties: { title: 'Devis' } },
      { properties: { title: 'Transactions' } },
    ],
  };

  const spreadsheet = await googleFetch(url, token, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const spreadsheetId = spreadsheet.spreadsheetId;

  // Now, populate default headers for each sheet
  // Configuration Sheet pre-filled with krukov tek antsirabe info
  await writeSheetValues(spreadsheetId, 'Configuration!A1:B14', [
    ['Clé', 'Valeur'],
    ['siret', ''],
    ['vatNumber', ''],
    ['nif', ''],
    ['stat', ''],
    ['address', 'Lot 0704b41BIS ANTSEVA ANTSIRABE'],
    ['ownerName', 'tsinjo anderson'],
    ['companyName', 'krukov tek antsirabe'],
    ['email', 'tsinjomarkov0310@gmail.com'],
    ['phone', '0335184875'],
    ['legalStatus', 'micro-entreprise'],
    ['activityType', 'service'],
    ['vatRegime', 'non-assujetti'],
    ['taxSystem', 'standard'],
  ], token);

  // Clients Sheet
  await writeSheetValues(spreadsheetId, 'Clients!A1:H1', [
    ['ID', 'Nom/Entreprise', 'Email', 'Téléphone', 'Adresse', 'SIRET', 'TVA_Intracom', 'Date_Creation'],
  ], token);

  // Factures Sheet
  await writeSheetValues(spreadsheetId, 'Factures!A1:K1', [
    ['ID_Facture', 'ID_Client', 'Nom_Client', 'Date_Emission', 'Date_Echeance', 'Total_HT', 'Total_TTC', 'Total_TVA', 'Statut', 'Notes', 'Items_JSON'],
  ], token);

  // Devis Sheet
  await writeSheetValues(spreadsheetId, 'Devis!A1:K1', [
    ['ID_Devis', 'ID_Client', 'Nom_Client', 'Date_Emission', 'Date_Validite', 'Total_HT', 'Total_TTC', 'Total_TVA', 'Statut', 'Notes', 'Items_JSON'],
  ], token);

  // Transactions Sheet
  await writeSheetValues(spreadsheetId, 'Transactions!A1:J1', [
    ['ID', 'Date', 'Type', 'Categorie', 'Description', 'Montant_HT', 'Montant_TTC', 'Montant_TVA', 'ID_Facture', 'Moyen_Paiement'],
  ], token);

  return spreadsheetId;
}

// Helper to ensure all required tabs exist in an existing spreadsheet
export async function ensureTabsExist(spreadsheetId: string, token: string) {
  const urlMetadata = `${SHEETS_API_BASE}/${spreadsheetId}?fields=sheets(properties(title))`;
  const metadata = await googleFetch(urlMetadata, token);
  const existingTitles = metadata.sheets.map((s: any) => s.properties.title);

  const requests = [];
  const sheetsToCreate = [];

  if (!existingTitles.includes('Devis')) {
    requests.push({
      addSheet: {
        properties: {
          title: 'Devis',
        },
      },
    });
    sheetsToCreate.push('Devis');
  }

  if (requests.length > 0) {
    const urlUpdate = `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`;
    await googleFetch(urlUpdate, token, {
      method: 'POST',
      body: JSON.stringify({ requests }),
    });

    if (sheetsToCreate.includes('Devis')) {
      await writeSheetValues(spreadsheetId, 'Devis!A1:K1', [
        ['ID_Devis', 'ID_Client', 'Nom_Client', 'Date_Emission', 'Date_Validite', 'Total_HT', 'Total_TTC', 'Total_TVA', 'Statut', 'Notes', 'Items_JSON'],
      ], token);
    }
  }
}

// Helper to write values
export async function writeSheetValues(spreadsheetId: string, range: string, values: any[][], token: string) {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  return googleFetch(url, token, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
}

// Helper to read values
export async function readSheetValues(spreadsheetId: string, range: string, token: string): Promise<any[][]> {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}`;
  const data = await googleFetch(url, token);
  return data.values || [];
}

// Helper to append values
export async function appendSheetValues(spreadsheetId: string, range: string, values: any[][], token: string) {
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`;
  return googleFetch(url, token, {
    method: 'POST',
    body: JSON.stringify({ values }),
  });
}

// --- Company Settings CRUD ---
export async function loadSettings(spreadsheetId: string, token: string): Promise<CompanySettings> {
  const rows = await readSheetValues(spreadsheetId, 'Configuration!A1:B20', token);
  const settings: any = {
    siret: '',
    vatNumber: '',
    nif: '',
    stat: '',
    address: 'Lot 0704b41BIS ANTSEVA ANTSIRABE',
    ownerName: 'tsinjo anderson',
    companyName: 'krukov tek antsirabe',
    email: 'tsinjomarkov0310@gmail.com',
    phone: '0335184875',
    legalStatus: 'micro-entreprise',
    activityType: 'service',
    vatRegime: 'non-assujetti',
    taxSystem: 'standard',
  };

  // Skip header row
  for (let i = 1; i < rows.length; i++) {
    if (!rows[i]) continue;
    const key = rows[i][0];
    const val = rows[i][1];
    if (key in settings) {
      settings[key] = val;
    }
  }

  return settings as CompanySettings;
}

export async function saveSettings(spreadsheetId: string, settings: CompanySettings, token: string) {
  const values = [
    ['Clé', 'Valeur'],
    ['siret', settings.siret || ''],
    ['vatNumber', settings.vatNumber || ''],
    ['nif', settings.nif || ''],
    ['stat', settings.stat || ''],
    ['address', settings.address || ''],
    ['ownerName', settings.ownerName || ''],
    ['companyName', settings.companyName || ''],
    ['email', settings.email || ''],
    ['phone', settings.phone || ''],
    ['legalStatus', settings.legalStatus],
    ['activityType', settings.activityType],
    ['vatRegime', settings.vatRegime],
    ['taxSystem', settings.taxSystem],
  ];
  return writeSheetValues(spreadsheetId, 'Configuration!A1:B15', values, token);
}

// --- Clients CRUD ---
export async function loadClients(spreadsheetId: string, token: string): Promise<Client[]> {
  const rows = await readSheetValues(spreadsheetId, 'Clients!A2:H500', token);
  return rows.map(row => ({
    id: row[0] || '',
    name: row[1] || '',
    email: row[2] || '',
    phone: row[3] || '',
    address: row[4] || '',
    siret: row[5] || '',
    vatNumber: row[6] || '',
  }));
}

export async function addClient(spreadsheetId: string, client: Client, token: string) {
  const dateStr = new Date().toISOString().split('T')[0];
  const row = [
    client.id,
    client.name,
    client.email,
    client.phone || '',
    client.address || '',
    client.siret || '',
    client.vatNumber || '',
    dateStr
  ];
  return appendSheetValues(spreadsheetId, 'Clients!A:H', [row], token);
}

export async function updateClient(spreadsheetId: string, client: Client, token: string) {
  // We need to find the client's row
  const rows = await readSheetValues(spreadsheetId, 'Clients!A1:A500', token);
  const rowIndex = rows.findIndex(row => row[0] === client.id);
  if (rowIndex === -1) {
    throw new Error('Client non trouvé dans le fichier.');
  }

  const dateStr = new Date().toISOString().split('T')[0];
  const range = `Clients!A${rowIndex + 1}:H${rowIndex + 1}`;
  const values = [[
    client.id,
    client.name,
    client.email,
    client.phone || '',
    client.address || '',
    client.siret || '',
    client.vatNumber || '',
    dateStr
  ]];
  
  return writeSheetValues(spreadsheetId, range, values, token);
}

// --- Invoices CRUD ---
export async function loadInvoices(spreadsheetId: string, token: string): Promise<Invoice[]> {
  const rows = await readSheetValues(spreadsheetId, 'Factures!A2:K1000', token);
  return rows.map(row => {
    let items: InvoiceItem[] = [];
    try {
      items = JSON.parse(row[10] || '[]');
    } catch (e) {
      console.error('Failed to parse items JSON', row[10], e);
    }

    return {
      id: row[0] || '',
      clientId: row[1] || '',
      clientName: row[2] || '',
      issueDate: row[3] || '',
      dueDate: row[4] || '',
      totalHT: parseFloat(row[5] || '0'),
      totalTTC: parseFloat(row[6] || '0'),
      totalVAT: parseFloat(row[7] || '0'),
      status: (row[8] || 'draft') as any,
      notes: row[9] || '',
      items,
    };
  });
}

export async function addInvoice(spreadsheetId: string, invoice: Invoice, token: string) {
  const row = [
    invoice.id,
    invoice.clientId,
    invoice.clientName,
    invoice.issueDate,
    invoice.dueDate,
    invoice.totalHT.toString(),
    invoice.totalTTC.toString(),
    invoice.totalVAT.toString(),
    invoice.status,
    invoice.notes || '',
    JSON.stringify(invoice.items)
  ];
  return appendSheetValues(spreadsheetId, 'Factures!A:K', [row], token);
}

export async function updateInvoice(spreadsheetId: string, invoice: Invoice, token: string) {
  const rows = await readSheetValues(spreadsheetId, 'Factures!A1:A1000', token);
  const rowIndex = rows.findIndex(row => row[0] === invoice.id);
  if (rowIndex === -1) {
    throw new Error('Facture non trouvée dans le fichier.');
  }

  const range = `Factures!A${rowIndex + 1}:K${rowIndex + 1}`;
  const values = [[
    invoice.id,
    invoice.clientId,
    invoice.clientName,
    invoice.issueDate,
    invoice.dueDate,
    invoice.totalHT.toString(),
    invoice.totalTTC.toString(),
    invoice.totalVAT.toString(),
    invoice.status,
    invoice.notes || '',
    JSON.stringify(invoice.items)
  ]];

  return writeSheetValues(spreadsheetId, range, values, token);
}

// --- Transactions CRUD (Recettes & Dépenses) ---
export async function loadTransactions(spreadsheetId: string, token: string): Promise<Transaction[]> {
  const rows = await readSheetValues(spreadsheetId, 'Transactions!A2:J2000', token);
  return rows.map(row => ({
    id: row[0] || '',
    date: row[1] || '',
    type: (row[2] || 'recette') as any,
    category: row[3] || '',
    description: row[4] || '',
    amountHT: parseFloat(row[5] || '0'),
    amountTTC: parseFloat(row[6] || '0'),
    vatAmount: parseFloat(row[7] || '0'),
    invoiceId: row[8] || '',
    paymentMethod: (row[9] || 'virement') as any,
  }));
}

export async function addTransaction(spreadsheetId: string, transaction: Transaction, token: string) {
  const row = [
    transaction.id,
    transaction.date,
    transaction.type,
    transaction.category,
    transaction.description,
    transaction.amountHT.toString(),
    transaction.amountTTC.toString(),
    transaction.vatAmount.toString(),
    transaction.invoiceId || '',
    transaction.paymentMethod
  ];
  return appendSheetValues(spreadsheetId, 'Transactions!A:J', [row], token);
}

export async function updateTransaction(spreadsheetId: string, transaction: Transaction, token: string) {
  const rows = await readSheetValues(spreadsheetId, 'Transactions!A1:A2000', token);
  const rowIndex = rows.findIndex(row => row[0] === transaction.id);
  if (rowIndex === -1) {
    throw new Error('Transaction non trouvée dans le fichier.');
  }

  const range = `Transactions!A${rowIndex + 1}:J${rowIndex + 1}`;
  const values = [[
    transaction.id,
    transaction.date,
    transaction.type,
    transaction.category,
    transaction.description,
    transaction.amountHT.toString(),
    transaction.amountTTC.toString(),
    transaction.vatAmount.toString(),
    transaction.invoiceId || '',
    transaction.paymentMethod
  ]];

  return writeSheetValues(spreadsheetId, range, values, token);
}

export async function deleteTransaction(spreadsheetId: string, transactionId: string, token: string) {
  // Because deleting a row is slightly complex in the Values API, we can either clear the row,
  // or use the batchUpdate spreadsheets API to delete the row dimension.
  // Cleared row is simpler, but a physical deletion of row keeps it tidy.
  // Let's implement physical row deletion via spreadsheet batchUpdate! It's very professional!
  const rows = await readSheetValues(spreadsheetId, 'Transactions!A1:A2000', token);
  const rowIndex = rows.findIndex(row => row[0] === transactionId);
  if (rowIndex === -1) {
    throw new Error('Transaction non trouvée dans le fichier.');
  }

  // To delete a row physically, we need the sheetId of the "Transactions" tab.
  // We can fetch the spreadsheet metadata to find the Transactions sheetId.
  const urlMetadata = `${SHEETS_API_BASE}/${spreadsheetId}?fields=sheets(properties(sheetId,title))`;
  const metadata = await googleFetch(urlMetadata, token);
  const sheet = metadata.sheets.find((s: any) => s.properties.title === 'Transactions');
  if (!sheet) {
    throw new Error('Onglet Transactions non trouvé.');
  }
  const sheetId = sheet.properties.sheetId;

  const urlUpdate = `${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`;
  const body = {
    requests: [
      {
        deleteDimension: {
          range: {
            sheetId,
            dimension: 'ROWS',
            startIndex: rowIndex,
            endIndex: rowIndex + 1,
          },
        },
      },
    ],
  };

  return googleFetch(urlUpdate, token, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// --- Quotes CRUD ---
export async function loadQuotes(spreadsheetId: string, token: string): Promise<Quote[]> {
  const rows = await readSheetValues(spreadsheetId, 'Devis!A2:K1000', token);
  return rows.map(row => {
    let items: InvoiceItem[] = [];
    try {
      items = JSON.parse(row[10] || '[]');
    } catch (e) {
      console.error('Failed to parse items JSON', row[10], e);
    }

    return {
      id: row[0] || '',
      clientId: row[1] || '',
      clientName: row[2] || '',
      issueDate: row[3] || '',
      validUntil: row[4] || '',
      totalHT: parseFloat(row[5] || '0'),
      totalTTC: parseFloat(row[6] || '0'),
      totalVAT: parseFloat(row[7] || '0'),
      status: (row[8] || 'draft') as any,
      notes: row[9] || '',
      items,
    };
  });
}

export async function addQuote(spreadsheetId: string, quote: Quote, token: string) {
  const row = [
    quote.id,
    quote.clientId,
    quote.clientName,
    quote.issueDate,
    quote.validUntil,
    quote.totalHT.toString(),
    quote.totalTTC.toString(),
    quote.totalVAT.toString(),
    quote.status,
    quote.notes || '',
    JSON.stringify(quote.items)
  ];
  return appendSheetValues(spreadsheetId, 'Devis!A:K', [row], token);
}

export async function updateQuote(spreadsheetId: string, quote: Quote, token: string) {
  const rows = await readSheetValues(spreadsheetId, 'Devis!A1:A1000', token);
  const rowIndex = rows.findIndex(row => row[0] === quote.id);
  if (rowIndex === -1) {
    throw new Error('Devis non trouvé dans le fichier.');
  }

  const range = `Devis!A${rowIndex + 1}:K${rowIndex + 1}`;
  const values = [[
    quote.id,
    quote.clientId,
    quote.clientName,
    quote.issueDate,
    quote.validUntil,
    quote.totalHT.toString(),
    quote.totalTTC.toString(),
    quote.totalVAT.toString(),
    quote.status,
    quote.notes || '',
    JSON.stringify(quote.items)
  ]];

  return writeSheetValues(spreadsheetId, range, values, token);
}

