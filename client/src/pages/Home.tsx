import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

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
              Connect your Xero account to view invoices and general ledger data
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
            <InvoicesSection />
            <GeneralLedgerSection />
          </div>
        )}
      </div>
    </div>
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
                  key={account.AccountID} 
                  className={index % 2 === 0 ? "bg-muted/30" : ""}
                  data-testid={`gl-row-${account.AccountID}`}
                >
                  <td className="p-2" data-testid={`text-code-${account.AccountID}`}>{account.Code}</td>
                  <td className="p-2" data-testid={`text-name-${account.AccountID}`}>{account.Name}</td>
                  <td className="p-2" data-testid={`text-type-${account.AccountID}`}>{account.Type}</td>
                  <td className="p-2">
                    <Badge 
                      variant={account.Status === "ACTIVE" ? "default" : "secondary"}
                      data-testid={`badge-status-${account.AccountID}`}
                    >
                      {account.Status}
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
