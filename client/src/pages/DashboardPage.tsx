// Placeholder Dashboard (TAH-17): the page a person lands on after signing in. The top bar already
// shows who is signed in. M3 adds the totals and the revenue and cost chart.
export function DashboardPage() {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-xl font-semibold">Dashboard</h1>
      <p className="text-sm text-muted-foreground">Totals and the revenue and cost chart arrive in M3.</p>
    </div>
  )
}
