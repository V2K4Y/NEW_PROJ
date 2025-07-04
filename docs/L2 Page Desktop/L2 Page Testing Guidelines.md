## 🧪 Desktop L2 Page – Testing Guidelines for New Features / Bug Fixes

Whenever a new feature is added or a bug fix is made to the **Desktop L2 Page**, it is mandatory to validate functionality under the following scenarios to ensure complete product coverage:

### Test Scenarios to Validate:

1. **Single Product Present on L2 Page**  
   Ensure the L2 page loads and functions correctly when only **one** of the following products is available:  
   - Live Class  
   - Video Course  
   - E-Library  
   - Test Series  

   ➤ Confirm that UI components, product titles, and interactions specific to the available product are displayed and behave as expected.

2. **All Products Present on L2 Page**  
   Validate the L2 page where **all four** products (Live Class, Video Course, E-Library, Test Series) are available.  

   ➤ Verify tab switching, content loading, responsiveness, product cards, unlock packages sections.

3. **Test Series Absent but Other Products Present**  
   Test the case where **Test Series is not available**, but **Live Class, Video Course, and E-Library** are present.  

   ➤ Ensure that the UI adapts gracefully, the "Test Series" tab is hidden or disabled, and no errors occur due to the absence of data and verify unlock packages section.

---

### 🔗 Test Scenarios & L2 Page URLs with IDs

#### Single Product Present

- 🔹 **Only Live Class**  
  - **L2 ID:** `1957`  
  - **Course:** *Kshitij Live Course 1*  
  **URL:** [https://stgtestseries.edugorilla.com/tests/1957/kshitij-live-course-1](https://stgtestseries.edugorilla.com/tests/1957/kshitij-live-course-1)

- 🔹 **Only Test Series**  
  - **L2 ID:** `217`  
  - **Course:** *Fahad Oct 1*  
  - **URL:** [https://stgwhitelabeltestseries.edugorilla.com/tests/217/fahad-oct-1](https://stgwhitelabeltestseries.edugorilla.com/tests/217/fahad-oct-1)

---

#### Two or More Products Present

- 🔹 **Video Course + Test Series**  
  - **L2 ID:** `191`  
  - **Course:** *BSSC Stenographer*  
  - **URL:** [https://stgwhitelabeltestseries.edugorilla.com/tests/191/bssc-stenographer](https://stgwhitelabeltestseries.edugorilla.com/tests/191/bssc-stenographer)

- 🔹 **E-Library + Test Series**  
  - **L2 ID:** `188`  
  - **Course:** *PFRDA Officer Grade A*  
 - **URL:** [https://stgwhitelabeltestseries.edugorilla.com/tests/188/pfrda-officer-grade-a](https://stgwhitelabeltestseries.edugorilla.com/tests/188/pfrda-officer-grade-a)

---

#### Live Class, Video Course and E-Library available but Testseries is unavailable -

- 🔹 **Live Class + Video Course + E-Library**
  - **L2 ID:** `83`  
  - **Course:** *SSC CGL*  
  - **URL:** [https://stgwhitelabeltestseries.edugorilla.com/tests/83/ssc-cgl](https://stgwhitelabeltestseries.edugorilla.com/tests/83/ssc-cgl)

  ---

#### All Products Present

- 🔹 **Live Class + Video Course + E-Library + Test Series**  
  - **L2 ID:** `1992`  
  - **Course:** *SSC CGL*  
  - **URL:** [https://stgtestseries.edugorilla.com/tests/1992/ssc-cgl](https://stgtestseries.edugorilla.com/tests/1992/ssc-cgl)


#### 📝 Notes

All testing should be performed on the following staging environments on L2 page with login and logout case:
- 🔹 [stgtest](https://stgtestseries.edugorilla.com/)
- 🔹 [stgwhitelabeltestseries](https://stgwhitelabeltestseries.edugorilla.com/)


---
