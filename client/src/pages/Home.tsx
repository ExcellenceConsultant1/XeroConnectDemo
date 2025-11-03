import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Download } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Home() {
  const { data: status } = useQuery({
    queryKey: ["/api/status"],
  });

  const disconnectMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/disconnect"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gl"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reports/profit-loss"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reports/balance-sheet"] });
      queryClient.invalidateQueries({ queryKey: ["/api/connections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/fetch-all-reports"] });
    },
  });

  const handleConnect = () => {
    window.location.href = "/api/connect";
  };

  const handleDisconnect = () => {
    disconnectMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8 border-b pb-4">
          <h1 className="text-3xl font-bold" data-testid="text-title">Xero Integration Demo</h1>
          {status?.connected && (
            <div className="flex items-center gap-4">
              <Badge variant="default" data-testid="badge-status">Connected</Badge>
              <Button 
                variant="outline" 
                onClick={handleDisconnect}
                disabled={disconnectMutation.isPending}
                data-testid="button-disconnect"
              >
                {disconnectMutation.isPending ? "Disconnecting..." : "Disconnect"}
              </Button>
            </div>
          )}
        </div>

        {!status?.connected ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-6" data-testid="text-description">
              Connect your Xero account to view invoices, general ledger data, and financial reports
            </p>
            <Button 
              onClick={handleConnect}
              size="lg"
              data-testid="button-connect"
            >
              Connect to Xero
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            <MultiTenantReportsSection />
            <InvoicesSection />
            <GeneralLedgerSection />
            <ReportsSection />
          </div>
        )}
      </div>
    </div>
  );
}

function MultiTenantReportsSection() {
  const { toast } = useToast();
  const [downloadFormat, setDownloadFormat] = useState<string>("json");
  const { data: allReports, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["/api/fetch-all-reports"],
    enabled: false,
  });

  const { data: connections } = useQuery({
    queryKey: ["/api/connections"],
  });

  const handleFetchAllReports = () => {
    refetch();
  };

  const handleDownloadReports = async () => {
    try {
      const response = await fetch(`/api/download-reports?format=${downloadFormat}`);
      
      if (!response.ok) {
        throw new Error('Failed to download reports');
      }
      
      const blob = await response.blob();
      const timestamp = new Date().toISOString().split('T')[0];
      
      const extensions: { [key: string]: string } = {
        json: 'json',
        pdf: 'pdf',
        excel: 'xlsx',
      };
      
      const extension = extensions[downloadFormat] || 'json';
      const filename = `xero-reports-${timestamp}.${extension}`;
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Success",
        description: `Reports downloaded as ${filename}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download reports",
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Multi-Tenant Reports</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {connections?.length ? `${connections.length} organization(s) connected` : 'Loading organizations...'}
          </p>
        </div>
        <div className="flex gap-2 items-center">
          <Button 
            variant="default" 
            size="lg"
            onClick={handleFetchAllReports}
            disabled={isFetching}
            data-testid="button-fetch-all-reports"
          >
            {isFetching ? "Fetching..." : "Fetch All Reports"}
          </Button>
          <Select value={downloadFormat} onValueChange={setDownloadFormat}>
            <SelectTrigger className="w-32" data-testid="select-format">
              <SelectValue placeholder="Format" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="json">JSON</SelectItem>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="excel">Excel</SelectItem>
            </SelectContent>
          </Select>
          <Button 
            variant="outline" 
            size="lg"
            onClick={handleDownloadReports}
            disabled={!allReports}
            data-testid="button-download-reports"
          >
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : allReports ? (
          <div className="space-y-6">
            <div className="p-4 bg-muted/30 rounded-md">
              <p className="text-sm font-medium">
                Successfully fetched reports from {allReports.totalOrganizations} organization(s)
              </p>
            </div>
            
            {allReports.reports?.map((orgReport: any) => (
              <div 
                key={orgReport.tenantId} 
                className="border rounded-md p-6 space-y-4"
                data-testid={`org-report-${orgReport.tenantId}`}
              >
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="text-lg font-semibold" data-testid={`org-name-${orgReport.tenantId}`}>
                      {orgReport.tenantName}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Type: {orgReport.tenantType} • ID: {orgReport.tenantId?.substring(0, 8)}...
                    </p>
                  </div>
                  {orgReport.error ? (
                    <Badge variant="destructive">Error</Badge>
                  ) : (
                    <Badge variant="default">Success</Badge>
                  )}
                </div>

                {orgReport.error ? (
                  <p className="text-sm text-destructive">{orgReport.error}</p>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="p-4 bg-muted/20 rounded-md">
                      <h4 className="font-medium mb-2">Profit & Loss</h4>
                      <p className="text-sm text-muted-foreground">
                        Report Date: {orgReport.profitLoss?.reportDate || 'N/A'}
                      </p>
                      {orgReport.profitLoss?.rows && (
                        <p className="text-sm mt-1">
                          {orgReport.profitLoss.rows.length} sections loaded
                        </p>
                      )}
                    </div>
                    
                    <div className="p-4 bg-muted/20 rounded-md">
                      <h4 className="font-medium mb-2">Balance Sheet</h4>
                      <p className="text-sm text-muted-foreground">
                        Report Date: {orgReport.balanceSheet?.reportDate || 'N/A'}
                      </p>
                      {orgReport.balanceSheet?.rows && (
                        <p className="text-sm mt-1">
                          {orgReport.balanceSheet.rows.length} sections loaded
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            Click "Fetch All Reports" to automatically retrieve Profit & Loss and Balance Sheet reports from all connected Xero organizations.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function InvoicesSection() {
  const { data: invoices, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["/api/invoices"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle>Recent Invoices (First 5)</CardTitle>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          data-testid="button-refresh-invoices"
        >
          {isFetching ? "Refreshing..." : "Refresh"}
        </Button>
      </CardHeader>
      <CardContent>
        {!invoices || invoices.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No invoices found. Create an invoice in Xero and click Refresh.
          </div>
        ) : (
          <div className="space-y-4">
            {invoices.map((invoice: any) => (
            <div 
              key={invoice.InvoiceID} 
              className="border rounded-md p-4"
              data-testid={`invoice-${invoice.InvoiceID}`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Invoice Number</p>
                  <p className="font-medium" data-testid={`text-invoice-number-${invoice.InvoiceID}`}>
                    {invoice.InvoiceNumber}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Contact</p>
                  <p className="font-medium" data-testid={`text-contact-${invoice.InvoiceID}`}>
                    {invoice.Contact?.Name}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Date</p>
                  <p className="font-medium" data-testid={`text-date-${invoice.InvoiceID}`}>
                    {invoice.Date}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Amount</p>
                  <p className="font-medium" data-testid={`text-amount-${invoice.InvoiceID}`}>
                    ${invoice.Total}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Status</p>
                  <Badge 
                    variant={invoice.Status === "PAID" ? "default" : "secondary"}
                    data-testid={`badge-status-${invoice.InvoiceID}`}
                  >
                    {invoice.Status}
                  </Badge>
                </div>
              </div>
            </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ReportsSection() {
  const { data: profitLoss, isLoading: plLoading, refetch: refetchPL, isFetching: plFetching } = useQuery({
    queryKey: ["/api/reports/profit-loss"],
  });

  const { data: balanceSheet, isLoading: bsLoading, refetch: refetchBS, isFetching: bsFetching } = useQuery({
    queryKey: ["/api/reports/balance-sheet"],
  });

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>Profit & Loss Report</CardTitle>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => refetchPL()}
            disabled={plFetching}
            data-testid="button-refresh-profit-loss"
          >
            {plFetching ? "Refreshing..." : "Refresh"}
          </Button>
        </CardHeader>
        <CardContent>
          {plLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Report Date: {profitLoss?.reportDate || 'N/A'}
              </p>
              <p className="text-sm">
                {profitLoss?.reportName || 'No report data available'}
              </p>
              {profitLoss?.rows && profitLoss.rows.length > 0 && (
                <div className="mt-4 p-4 bg-muted/30 rounded-md">
                  <p className="text-sm font-medium">
                    Report loaded successfully with {profitLoss.rows.length} sections
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>Balance Sheet Report</CardTitle>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => refetchBS()}
            disabled={bsFetching}
            data-testid="button-refresh-balance-sheet"
          >
            {bsFetching ? "Refreshing..." : "Refresh"}
          </Button>
        </CardHeader>
        <CardContent>
          {bsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Report Date: {balanceSheet?.reportDate || 'N/A'}
              </p>
              <p className="text-sm">
                {balanceSheet?.reportName || 'No report data available'}
              </p>
              {balanceSheet?.rows && balanceSheet.rows.length > 0 && (
                <div className="mt-4 p-4 bg-muted/30 rounded-md">
                  <p className="text-sm font-medium">
                    Report loaded successfully with {balanceSheet.rows.length} sections
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function GeneralLedgerSection() {
  const { data: glData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["/api/gl"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>General Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle>General Ledger Accounts</CardTitle>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          data-testid="button-refresh-gl"
        >
          {isFetching ? "Refreshing..." : "Refresh"}
        </Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left p-2 text-sm font-medium text-muted-foreground">Code</th>
                <th className="text-left p-2 text-sm font-medium text-muted-foreground">Name</th>
                <th className="text-left p-2 text-sm font-medium text-muted-foreground">Type</th>
                <th className="text-left p-2 text-sm font-medium text-muted-foreground">Status</th>
              </tr>
            </thead>
            <tbody>
              {glData?.map((account: any, index: number) => (
                <tr 
                  key={account.accountID} 
                  className={index % 2 === 0 ? "bg-muted/30" : ""}
                  data-testid={`gl-row-${account.accountID}`}
                >
                  <td className="p-2" data-testid={`text-code-${account.accountID}`}>{account.code}</td>
                  <td className="p-2" data-testid={`text-name-${account.accountID}`}>{account.name}</td>
                  <td className="p-2" data-testid={`text-type-${account.accountID}`}>{account.type}</td>
                  <td className="p-2">
                    <Badge 
                      variant={account.status === "ACTIVE" ? "default" : "secondary"}
                      data-testid={`badge-status-${account.accountID}`}
                    >
                      {account.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
