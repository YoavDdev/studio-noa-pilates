/** Shown where a feature needs the customers-billing migration and it has not been applied yet. */
export function SchemaNotice({ what }: { what: string }) {
  return (
    <p className="adm-empty" role="note">
      {what} עדיין לא זמין: צריך להחיל את עדכון מסד הנתונים{' '}
      <span className="adm-code">20261203000000_customers_billing.sql</span>. עד אז שאר העמוד עובד כרגיל.
    </p>
  )
}
