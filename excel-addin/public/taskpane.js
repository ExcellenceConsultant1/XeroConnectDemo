let dialog;
let selectedCompany = null;

Office.onReady((info) => {
    if (info.host === Office.HostType.Excel) {
        document.getElementById("selectCompanyBtn").addEventListener("click", openCompanyDialog);
        document.getElementById("importGLBtn").addEventListener("click", importGeneralLedger);
    }
});

function openCompanyDialog() {
    const dialogUrl = window.location.origin + "/excel/dialog";
    
    Office.context.ui.displayDialogAsync(
        dialogUrl,
        { height: 60, width: 50 },
        (asyncResult) => {
            if (asyncResult.status === Office.AsyncResultStatus.Succeeded) {
                dialog = asyncResult.value;
                
                dialog.addEventHandler(
                    Office.EventType.DialogMessageReceived,
                    processCompanySelection
                );
                
                dialog.addEventHandler(
                    Office.EventType.DialogEventReceived,
                    (arg) => {
                        if (arg.error === 12006) {
                            updateStatus("Dialog was closed", "error");
                        }
                    }
                );
            } else {
                updateStatus("Failed to open dialog: " + asyncResult.error.message, "error");
            }
        }
    );
}

function processCompanySelection(arg) {
    try {
        const message = JSON.parse(arg.message);
        
        if (message.type === "company-selected") {
            selectedCompany = {
                id: message.companyId,
                name: message.companyName
            };
            
            document.getElementById("selectedCompanyName").textContent = message.companyName;
            document.getElementById("selectedCompanyDisplay").classList.add("visible");
            
            updateStatus("Company selected. Click 'Import General Ledger' to continue.", "info");
            document.getElementById("importGLBtn").disabled = false;
            
            if (dialog) {
                dialog.close();
            }
        } else if (message.type === "error") {
            updateStatus("Error: " + message.message, "error");
        }
    } catch (error) {
        updateStatus("Failed to process selection: " + error.message, "error");
    }
}

async function importGeneralLedger() {
    if (!selectedCompany) {
        updateStatus("Please select a company first", "error");
        return;
    }
    
    const importBtn = document.getElementById("importGLBtn");
    importBtn.disabled = true;
    updateStatus("Fetching general ledger data...", "info", true);
    
    try {
        const apiUrl = `${window.location.origin}/api/xero/general-ledger?company_id=${encodeURIComponent(selectedCompany.id)}`;
        const response = await fetch(apiUrl);
        
        if (!response.ok) {
            throw new Error(`API error: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        
        await Excel.run(async (context) => {
            const sheet = context.workbook.worksheets.getActiveWorksheet();
            
            sheet.getRange("A1:E1").values = [["Date", "Account", "Debit", "Credit", "Description"]];
            sheet.getRange("A1:E1").format.font.bold = true;
            sheet.getRange("A1:E1").format.fill.color = "#13B5EA";
            sheet.getRange("A1:E1").format.font.color = "#FFFFFF";
            
            if (data.ledgerEntries && data.ledgerEntries.length > 0) {
                const rows = data.ledgerEntries.map(entry => [
                    entry.date || "",
                    entry.account || "",
                    entry.debit || "",
                    entry.credit || "",
                    entry.description || ""
                ]);
                
                const dataRange = sheet.getRange(`A2:E${rows.length + 1}`);
                dataRange.values = rows;
                dataRange.format.autofitColumns();
            }
            
            sheet.getRange("A1:E1").format.autofitColumns();
            
            await context.sync();
            
            updateStatus(`Successfully imported ${data.ledgerEntries?.length || 0} entries from ${selectedCompany.name}`, "success");
        });
        
    } catch (error) {
        updateStatus("Import failed: " + error.message, "error");
    } finally {
        importBtn.disabled = false;
    }
}

function updateStatus(message, type = "info", showLoading = false) {
    const statusDiv = document.getElementById("status");
    const loadingHtml = showLoading ? '<span class="loading"></span>' : '';
    
    if (type === "success") {
        statusDiv.innerHTML = `<div class="success">${message}${loadingHtml}</div>`;
    } else if (type === "error") {
        statusDiv.innerHTML = `<div class="error">${message}${loadingHtml}</div>`;
    } else {
        statusDiv.innerHTML = `<div class="info">${message}${loadingHtml}</div>`;
    }
}
