## 📄 L2 Page Desktop – Overview

The **L2 Page** on Desktop is designed to display detailed course offerings and product tabs for a specific exam or topic. It dynamically adapts based on the products available for a course.

---

### 🧩 L2 Page Contains Multiple Parts:

#### 1. 🔖 **Header Section(Breadcrumb)**
- Displays course title, exam name, and meta information.
- Includes breadcrumbs and dynamic course icons (Live, Video, etc.).

#### 2. 🗂️ **Product Tabs**
- Tabs are conditionally rendered based on product availability.
- The following tabs may be present:
  - **Live Class**
  - **Video Course**
  - **E-Library**
  - **Test Series**
  - **Quizes**
  - **About Exam Info**
  - **FAQs**

> ⚠️ If a product is not available (e.g., no Test Series), its tab should be hidden from the UI.

#### 3. 🧠 **Product Content Blocks**
Each tab contains its own componentized content view:

- **Live Class Tab**
  - Batch cards with thumbnail, ,batch duration, teacher name,language code, and CTA.

- **Video Course Tab**
  - Course cards with thumbnail, course name, total video, duration, and CTA.

- **E-Library Tab**
  - Course cards with thumbnail, course name, total pdf, duration, and CTA.
  - Download and preview options (if enabled).

- **Test Series Tab**
  - Displays list of test series or mock exams.
  - CTA to start test, view report, or buy package.

  - **Quizes**
  - Displays list of test series quizes.


#### 4. 🎯 **About Exam Info**
- This section is usually placed **below the product tabs** and provides rich textual information about the exam.
- Common elements include:
  - Exam overview and highlights
  - Eligibility criteria or syllabus info
  - Course objectives or learning outcomes
  - Instructor/Faculty details (optional)

#### 5. 🎯 **Unlock Packageses section**
- Appears within each product card or batch block.
- Integrates pricing, enrollment status, and offer tags (if applicable).

#### 6. 💬 **FAQ Section**
- Rich content below product blocks.
- May include:
  - Exam overview
  - FAQs
  - "Why choose this course?" type marketing content
---

### 🔄 Dynamic Behavior

- The L2 page is fully **responsive** and adapts for screen width and product presence.
- Supports both **Logged-In** and **Guest** user views with different access controls.

---

### 🧪 Related Testing Docs

Please refer to the [📄 L2 Page – Testing Guidelines](./L2%20Page%20Testing%20Guidelines.md) for end-to-end validation scenarios and example L2 IDs.


---
