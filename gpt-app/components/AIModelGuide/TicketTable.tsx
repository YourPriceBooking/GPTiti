import { frontendUrl } from "@/config/publicSite.json";
import { tickets } from "./TicketTableImage";
import styles from "./TicketTable.module.css";

const downloadPath = `${new URL(frontendUrl).pathname}/ai-models-guide/open-tickets.png`;

export default function TicketTable() {
  return (
    <>
      <table className={styles.table}>
        <caption>{tickets.caption}</caption>
        <colgroup span={1} />
        {tickets.months.map(month => <colgroup key={month} span={2} />)}
        <thead>
          <tr>
            <th scope="col" rowSpan={2}>Team</th>
            {tickets.months.map(month => <th key={month} scope="colgroup" colSpan={2}>{month}</th>)}
          </tr>
          <tr>
            {tickets.months.map(month => tickets.labels.map(label => (
              <th key={month + label} scope="col">{label}</th>
            )))}
          </tr>
        </thead>
        <tbody>
          {tickets.rows.map(([team, ...values]) => (
            <tr key={team}>
              <th scope="row">{team}</th>
              {values.map((value, index) => <td key={index}>{value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.instruction}>
        <a href={downloadPath} download="open-tickets.png">Download table as PNG</a>
        {" · "}Attach the same image in a fresh chat with each model, then paste the prompt below.
      </p>
    </>
  );
}
