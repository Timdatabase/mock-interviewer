export const seed = `
CREATE TABLE customers(id INTEGER PRIMARY KEY, name TEXT);
INSERT INTO customers VALUES (1,'Mina'),(2,'Jo'),(3,'Lee'),(4,'Ari');
CREATE TABLE orders(id INTEGER PRIMARY KEY,customer_id INTEGER,created_at TEXT,amount INTEGER);
INSERT INTO orders VALUES
 (11,1,'2026-01-03',50),(12,1,'2026-01-05',50),(13,1,'2026-01-01',30),
 (14,2,'2026-01-04',70),(15,3,'2026-01-09',20),(16,3,'2026-01-09',20),(17,3,'2026-01-09',20);
`;
export const sqlCases = {
  join: {
    question:
      "List every customer, including those without orders. Return customer ID, name and order count, ordered by customer ID.",
    expected: [
      [1, "Mina", 3],
      [2, "Jo", 1],
      [3, "Lee", 3],
      [4, "Ari", 0],
    ],
    followUp: "Why does COUNT(*) give a different result for Ari?",
    check: "Keep customers with no orders and return a zero count.",
  },
  group: {
    question:
      "Return customer ID and total order amount for customers with at least two orders. Sort by total descending, then customer ID.",
    expected: [
      [1, 130],
      [3, 60],
    ],
    followUp: "How would you exclude orders before a cutoff date?",
    check: "Separate filtering individual rows from filtering customer groups.",
  },
  rank: {
    question:
      "Return customer ID, order ID and amount for the top two orders per customer, sorted by customer ID then rank. Rank by amount descending, newest date first, then lowest order ID.",
    expected: [
      [1, 12, 50],
      [1, 11, 50],
      [2, 14, 70],
      [3, 15, 20],
      [3, 16, 20],
    ],
    followUp: "Why might ranking tied rows return more than two orders?",
    check: "Resolve both date and ID ties. Keep customers with a single order.",
  },
};
export function sqlCase(evidence: string) {
  return /joins?|left outer/i.test(evidence)
    ? sqlCases.join
    : /group by|aggregat|having/i.test(evidence)
      ? sqlCases.group
      : sqlCases.rank;
}
