let selectedCompanyId = null;
let selectedCompanyName = null;

Office.onReady(() => {
    loadXeroCompanies();
    document.getElementById("confirmBtn").addEventListener("click", confirmSelection);
});

async function loadXeroCompanies() {
    try {
        const response = await fetch(`${window.location.origin}/api/connections`);
        
        if (!response.ok) {
            throw new Error(`Failed to fetch companies: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.connections && data.connections.length > 0) {
            displayCompanies(data.connections);
        } else {
            showError("No Xero companies found. Please connect to Xero first from the main application.");
        }
    } catch (error) {
        showError("Error loading companies: " + error.message);
    }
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
