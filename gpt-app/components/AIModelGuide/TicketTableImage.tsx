export const tickets = {
  caption: "Open tickets at month-end",
  months: ["May", "June"],
  labels: ["Limit", "Actual"],
  rows: [
    ["North", 15, 17, 10, 12],
    ["South", 12, 14, 11, 10],
    ["West", 9, 8, 9, 11],
  ],
} as const;

// ImageResponse uses flex layout. Each month spans two equal-width cells.
const cell = {
  display: "flex", alignItems: "center", justifyContent: "center",
  width: 192, height: 76,
} as const;

export default function TicketTableImage() {
  return (
    <div style={{
      display: "flex", flexDirection: "column", justifyContent: "center",
      backgroundColor: "white", width: "100%", height: "100%", padding: "0 60px",
      color: "#183451", fontSize: 32,
    }}>
      <span style={{ fontSize: 46, fontWeight: 700, marginBottom: 30 }}>{tickets.caption}</span>
      <div style={{ display: "flex", fontWeight: 700, borderRadius: "18px 18px 0 0", overflow: "hidden" }}>
        <div style={{ ...cell, height: 152, backgroundColor: "#193754", color: "white" }}>Team</div>
        {tickets.months.map((month, index) => (
          <div key={month} style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ ...cell, width: 384, color: "white", backgroundColor: index ? "#16635e" : "#254b75" }}>
              {month}
            </div>
            <div style={{ display: "flex", backgroundColor: index ? "#e2f3f0" : "#e8f0f9" }}>
              {tickets.labels.map(label => <div key={label} style={cell}>{label}</div>)}
            </div>
          </div>
        ))}
      </div>
      {tickets.rows.map(([team, ...values], row) => (
        <div key={team} style={{
          display: "flex", backgroundColor: row % 2 ? "#f6f9fc" : "white",
          borderBottom: "2px solid #d8e1ea",
        }}>
          <div style={{ ...cell, fontWeight: 700 }}>{team}</div>
          {values.map((value, col) => (
            <div key={col} style={{ ...cell, borderLeft: col % 2 ? "0px solid transparent" : "2px solid #d8e1ea" }}>{value}</div>
          ))}
        </div>
      ))}
    </div>
  );
}
