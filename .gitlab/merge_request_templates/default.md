# **Common Testing Guidelines**
- [ ] Test all functionalities of code where the changes are done.
- [ ] Testing should be done on localhost for both priviledged (http://localhost:8001) and non-priviledged client (http://localhost:8002)
- [ ] After manager has approved the PR on Gitlab, testing should be done on staging server for both priviledged (https://stgtestseries.edugorilla.com) and non-priviledged client (https://stgwhitelabeltestseries.edugorilla.com/)

# **Backend Testing Guidelines**
- Dependency testing:
    - [ ] **Changes within API**:
        - Find all usages of that api in Frontend & Backend by searching handlers URL (exclude version string subpart if available) using `CTRL + SHIFT + F` and test that it is working fine at every place.
    - [ ] **Change in a Common Function**:
        - If changes occurred in any function then find all occurrences of that function using `CTRL + SHIFT + F` and test that it is working fine at every place it is called.
    - [ ] **DB Meta Key/Value Change**:
        - Find all the uses of keyword changed using `CTRL + SHIFT + F` in different APIs and test using the precedence of the changes within API.
    - [ ] **DB Schema Change Testing**:
        - Add all schema changes to the `util/createTables.py` file so they are applied for new clients as well.
        - Find all the uses of table on which updation is done using `CTRL + SHIFT + F`.
    - [ ] **Change done in handler URL**:
        - If the changes are done on URL level then all the methods should be tested in the respective handler.
    - [ ] Obtain sign-off from both Android and iOS teams for the API changes.
- Feature based testing:
    - [ ] In case of live class related changes, [SOP for Testing the Live Class](https://docs.google.com/document/d/1vcRJ3i3jW1u3-GUiDqUgUiwN--8bHWKGkU_p-Vj5hE4/edit#heading=h.aemdytpq2ui2) should be followed.
# **Frontend Testing Guidelines**
- Basic Testing
    - [ ] **Desktop Compatibility:** Test on Chrome, Safari, Firefox.
    - [ ] **Mobile Compatibility:** Test on chrome for Android and Chrome and Safari for iOS. ([Real Device Setup Guidelines](https://docs.google.com/document/d/1NKEIhgv74kmqZmfxfIoMSw5YdhF0AstZ_gf0XrosyZ4))
    - [ ] **Responsiveness:** Goto responsive mode and test on different screen sizes (from smallest- 320px to largest- 2560px); UI should not break.
- Dependency testing:
    - [ ] **JS & CSS file change**
        - Find all the occurrences of the **JS** and **CSS** files in which current changes are done using `CTRL + SHIFT + F` on the filename.
    - [ ] **Base file change**
        - Find all the occurrences of the .template file in which the current changes are done using `CTRL + SHIFT + F` on the `{% extends <filename>.template %}`
- Special case testing:
    - [ ] Test on iOS, Android and PWA app in case web-view is used, to confirm regarding the use of web-view, contact respective project owners.
    - [ ] Test for logged-in and logged-out users if changes occurred on L2 page.

# **I acknowledge below**
- [ ] [Guidelines for Coding Practices](https://docs.google.com/document/d/1r78pIV324wWfxwiMadsU1-M-0YITX2KK/edit#heading=h.5bv8q84hrkds) has been followed
- [ ] [Guidelines for Gitlab PR / Git / ClickUp](https://docs.google.com/document/d/1MWaBMyI9zm388_06rKD_HLPYAVk38erH/edit?usp=sharing&ouid=105122943417566769246&rtpof=true&sd=true) has been followed