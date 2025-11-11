let selectedCompanyId = null;
let selectedCompanyName = null;

Office.onReady(() => {
    loadXeroCompanies();
    document.getElementById("confirmBtn").addEventListener("click", confirmSelection);
    document.getElementById("openAppBtn").addEventListener("click", openMainApp);
    document.getElementById("retryBtn").addEventListener("click", retryLoading);
});

async function loadXeroCompanies() {
    try {
        const statusResponse = await fetch(`${window.location.origin}/api/status`);
        
        if (!statusResponse.ok) {
            throw new Error(`Failed to check connection status: ${statusResponse.status}`);
        }
        
        const statusData = await statusResponse.json();
        
        if (!statusData.connected) {
            showNotConnected();
            return;
        }
        
        const connectionsResponse = await fetch(`${window.location.origin}/api/connections`);
        
        if (!connectionsResponse.ok) {
            throw new Error(`Failed to fetch companies: ${connectionsResponse.status}`);
        }
        
        const connectionsData = await connectionsResponse.json();
        
        if (connectionsData.connections && connectionsData.connections.length > 0) {
            displayCompanies(connectionsData.connections);
        } else {
            showError("No Xero companies found. Please connect to at least one organization from the main application.");
        }
    } catch (error) {
        showError("Error loading companies: " + error.message);
    }
}

function retryLoading() {
    document.getElementById("notConnected").style.display = "none";
    document.getElementById("errorMessage").style.display = "none";
    document.getElementById("loadingMessage").style.display = "block";
    loadXeroCompanies();
}

function openMainApp() {
    window.open(window.location.origin, '_blank');
}

function showNotConnected() {
    document.getElementById("loadingMessage").style.display = "none";
    document.getElementById("companySelection").style.display = "none";
    document.getElementById("errorMessage").style.display = "none";
    document.getElementById("notConnected").style.display = "block";
}

function displayCompanies(companies) {
    document.getElementById("loadingMessage").style.display = "none";
    document.getElementById("companySelection").style.display = "block";
    
    const companyList = document.getElementById("companyList");
    companyList.innerHTML = "";
    
    companies.forEach(company => {
        const listItem = document.createElement("li");
        listItem.className = "company-item";
        listItem.dataset.companyId = company.tenantId;
        listItem.dataset.companyName = company.tenantName;
        listItem.innerHTML = `
            <div class="company-name">${company.tenantName}</div>
            <div class="company-id">ID: ${company.tenantId}</div>
        `;
        
        listItem.addEventListener("click", () => selectCompany(listItem));
        companyList.appendChild(listItem);
    });
}

function selectCompany(element) {
    document.querySelectorAll(".company-item").forEach(item => {
        item.classList.remove("selected");
    });
    
    element.classList.add("selected");
    selectedCompanyId = element.dataset.companyId;
    selectedCompanyName = element.dataset.companyName;
    
    document.getElementById("confirmBtn").disabled = false;
}

function confirmSelection() {
    if (!selectedCompanyId || !selectedCompanyName) {
        showError("Please select a company");
        return;
    }
    
    const message = {
        type: "company-selected",
        companyId: selectedCompanyId,
        companyName: selectedCompanyName
    };
    
    Office.context.ui.messageParent(JSON.stringify(message));
}

function showError(message) {
    document.getElementById("loadingMessage").style.display = "none";
    document.getElementById("companySelection").style.display = "none";
    const errorDiv = document.getElementById("errorMessage");
    errorDiv.textContent = message;
    errorDiv.style.display = "block";
}
