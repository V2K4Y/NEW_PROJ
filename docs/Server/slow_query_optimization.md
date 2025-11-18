# Issue: Fix Slow Queries

## Solution

When the database experiences performance degradation due to slow-running queries, optimization should be performed using structured analysis and corrective measures.

---
### Step 1: Identify Slow Queries

To generate the **slow_queries.txt** file, refer to the detailed instructions in the following documentation:

**shaman/docs/Server/website_slowness_fix.md**

This guide explains how to identify, log, and extract slow queries for performance analysis.

Once the file is generated:

- Obtain the **slow query list** from the slow query analysis output.  
- The generated queries will be available in **slow_queries.txt**.  
- Review each query to identify inefficiencies and performance bottlenecks.

---

### Step 2: Apply Optimization Techniques

#### **1. Use Indexing**
- Indexes help the database locate records quickly without performing full table scans, significantly improving query performance.  
- Proper indexing ensures efficient filtering, sorting, and joining of data.  
- However, avoid **excessive indexing**, as it can slow down **INSERT**, **UPDATE**, and **DELETE** operations.

**Best Practices:**
- Create indexes on columns frequently used in:
  - **WHERE** clauses  
  - **JOIN** conditions  
  - **ORDER BY** or **GROUP BY** statements  
- Use **composite indexes** for queries involving multiple columns.

**Example:**
```sql
CREATE INDEX idx_orders_customer_date ON orders (customer_id, order_date);
```

---

#### **2. Reduce Data Volume**
- Many slow queries process more data than necessary.  
- Reducing the amount of data retrieved or processed improves speed and reduces server load.

**Optimization Strategies:**
- **Select only required columns:**  
  Avoid **SELECT \***; explicitly mention the needed fields.  
- **Limit result size:**  
  Use pagination with **LIMIT** and **OFFSET** for large datasets.  
- **Pre-aggregate data:**  
  Use summary tables or materialized views instead of recalculating data repeatedly.  
- **Filter early:**  
  Apply restrictive **WHERE** conditions during joins rather than after.  

**Example:**
**Less efficient:**  
```sql
SELECT * FROM table1  
JOIN table2 ON table1.id = table2.id  
WHERE table1.name = 'some name';
```

**More efficient:**  
```sql
SELECT table1.id, table1.name  
FROM table1  
JOIN table2  
ON table1.id = table2.id  
AND table1.name = 'some name'  
AND table1.id IN (<list_of_ids>);
```

---

#### **3. Optimize Joins and Subqueries**
- Inefficient joins and subqueries are frequent causes of performance issues.  
- Choosing the right join strategy and ensuring indexed columns are used can improve efficiency significantly.

**Optimization Guidelines:**
- Replace **nested subqueries** with **joins** when possible.  
- Ensure all **join columns** are indexed.  
- Reorder joins to start with **smaller or more selective datasets**.  

**Example:**
**Inefficient:**  
```sql
SELECT * FROM customers  
WHERE id IN (SELECT customer_id FROM orders WHERE total > 100);
```

**Optimized:** 
```sql 
SELECT c.*  
FROM customers c  
JOIN orders o ON c.id = o.customer_id  
WHERE o.total > 100;
```

## Steps to execute the query and testing

1. **Generate the Query**  
   - Create or modify the query following the optimization guidelines mentioned above.

2. **Execute the Query**  
   - Open the following URL:  
     **https://testseries.edugorilla.com/admin/tech_team?action=execute_select_query**  
   - Paste and execute the query on this page.

3. **Measure Performance**  
   - Check the **execution time** displayed after running the query.

4. **Compare Results**  
   - Compare the **execution time before and after optimization** to evaluate performance improvements.