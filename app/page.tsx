import { AlertTriangle, KeyRound } from "lucide-react";
import Dashboard from "@/components/dashboard";
import { getDashboardData } from "@/lib/dashboard";
import { errorMessage } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const data = await getDashboardData();
    return <Dashboard initialData={data} />;
  } catch (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl items-center px-6 py-16">
        <div className="w-full rounded-3xl border border-amber-200 bg-amber-50 p-8">
          <div className="mb-4 flex items-center gap-3 text-amber-700">
            <AlertTriangle className="h-6 w-6" />
            <h1 className="text-xl font-semibold">Não foi possível carregar a SendPulse</h1>
          </div>
          <p className="text-sm leading-6 text-slate-600">{errorMessage(error)}</p>
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Preencha as credenciais no <code className="font-medium text-slate-700">.env</code> e
              reinicie o servidor.
            </p>
          </div>
        </div>
      </main>
    );
  }
}
