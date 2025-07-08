# **Common Testing Guidelines**

- Testing should be done on localhost for both priviledged ([http://localhost:8001](http://localhost:8001)) and non-priviledged client ([http://localhost:8002](http://localhost:8002))
  - [ ] 🟢 Tested
  - [ ] 🔴 Testing not required
- After manager has approved the PR on Gitlab, testing should be done on staging server for both priviledged (https://stgtestseries.edugorilla.com) and non-priviledged client (https://stgwhitelabeltestseries.edugorilla.com/)
  - [ ] 🟢 Tested
  - [ ] 🔴 Testing not required
- On resolving a bug, add a sub-task name **Bug Analysis** that includes a brief description of the issue, the implemented solution, reported source (such as mail title), and the related PR if the issue was introduced by a recent change; otherwise, mention that it was an existing bug. Also, ensure the bug is documented in the [doc](https://docs.google.com/spreadsheets/d/1vP3h26P-voZVnsVYRDhXE0NM9Bb452sL7ELNqF5fEBc/edit?gid=1277075568#gid=1277075568) for analysis.
  - [ ] 🟢 Done
  - [ ] 🔴 Not required

# **Backend Testing Guidelines**

- Dependency testing:
    - **Changes within API**:
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        > Find all usages of that api in Frontend & Backend by searching handlers URL (exclude version string subpart if available) using `CTRL + SHIFT + F` and test that it is working fine at every place.a
        - **Mention your test cases here -**
        1. 
    - **Change in a Common Function**:
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        > If changes occurred in any function then find all occurrences of that function using `CTRL + SHIFT + F` and test that it is working fine at every place it is called.
        - **Mention your test cases here -**
        1. 
    - **DB Meta Key/Value Change**:
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        > Find all the uses of keyword changed using `CTRL + SHIFT + F` in different APIs and test using the precedence of the changes within API.
        - **Mention your test cases here -**
        1. 
    - **DB Schema Change Testing**:
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        > Add all schema changes to the `util/createTables.py` file so they are applied for new clients as well.
        > Find all the uses of table on which updation is done using `CTRL + SHIFT + F`.
        - **Mention your test cases here -**
        1. 
    - **Change done in handler URL**:
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        > If the changes are done on URL level then all the methods should be tested in the respective handler.
        - **Mention your test cases here -**
        1. 
    - Obtain sign-off from both Android and iOS teams for the API changes.
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        * **Mention your test cases here -**
        1. 
- Feature based testing:
    - [ ] 🟢 Tested
    - [ ] 🔴 Testing not required
    > In case of live class related changes, [SOP for Testing the Live Class](https://docs.google.com/document/d/1vcRJ3i3jW1u3-GUiDqUgUiwN--8bHWKGkU_p-Vj5hE4/edit#heading=h.aemdytpq2ui2) should be followed.
    - **Mention your test cases here -**
    1. 

# **Frontend Testing Guidelines**

- Basic Testing
    - **Desktop Compatibility:** Test on Chrome, Safari, Firefox.
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
    - **Mobile Compatibility:** Test on chrome for Android and Chrome and Safari for iOS. (\[Real Device Setup Guidelines\](https://docs.google.com/document/d/
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required1NKEIhgv74kmqZmfxfIoMSw5YdhF0AstZ_gf0XrosyZ4))
    - **Responsiveness:** Goto responsive mode and test on different screen sizes (from smallest- 320px to largest- 2560px); UI should not break.
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
- Dependency testing:
    - **JS & CSS file change**
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        > Find all the occurrences of the **JS** and **CSS** files in which current changes are done using `CTRL + SHIFT + F` on the filename.
        - **Mention your test cases here -**
        1. 
    - **Base file change**
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        > Find all the occurrences of the .template file in which the current changes are done using `CTRL + SHIFT + F` on the `{% extends <filename>.template %}`
        - **Mention your test cases here -**
        1. 
- Special case testing:
    - Test on iOS, Android and PWA app in case web-view is used, to confirm regarding the use of web-view, contact respective project owners.
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        * **Mention your test cases here -**
        1. 
    - Test for logged-in and logged-out users if changes occurred on L2 page.
        - [ ] 🟢 Tested
        - [ ] 🔴 Testing not required
        * **Mention your test cases here -**
        1. 
    - L2 Page file Changes
        - [ ] 🟢 Tested — I have followed the [L2 Page Testing Guidelines](https://gitlab.com/shashwat-vik/shaman-mirror/-/blob/whitelabel/docs/L2%20Page%20Desktop/L2%20Page%20Testing%20Guidelines.md)
        - [ ] 🔴 Testing not required

# **I acknowledge below**
- [Guidelines for Coding Practices](https://docs.google.com/document/d/1r78pIV324wWfxwiMadsU1-M-0YITX2KK/edit#heading=h.5bv8q84hrkds) has been followed
    - [ ] 🟢 Accept
- [Guidelines for Gitlab PR / Git / ClickUp](https://docs.google.com/document/d/1MWaBMyI9zm388_06rKD_HLPYAVk38erH/edit?usp=sharing&ouid=105122943417566769246&rtpof=true&sd=true) has been followed
    - [ ] 🟢 Accept