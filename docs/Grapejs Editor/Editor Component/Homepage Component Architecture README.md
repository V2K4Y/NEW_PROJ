# 🏗️ Homepage Components Architecture (GrapesJS)

This document outlines the **standard structure and implementation pattern** used for all `Homepage Components` in our GrapesJS integration.

---

## 📦 Block Definition Pattern

## All homepage blocks follow a consistent object structure.

## How to create block components -
{
  category: 'Homepage Components',
  id: '<component_id>',
  label: '<i class="eg_gjs_label_icon fa fa-icon"></i><br/><b>Component Name</b>',
  content: {
     ...eg_gjs_parent_component_properties,
    components: [
      {
        name: '<Descriptive Name>',
        tagName: 'div',
        ...eg_gjs_child_component_properties,
        content: '<HTML content here>'
      },
      {
        tagName: 'script',
        selectable: false,
        content: '(' + (() => {
            // IIFE Script, we can add component related scripts inside this IIFE scripts of that component
        }).toString() + ')()'
      }
    ]
  }
}

## We can use properties inside components parent or child components as per our needs.
const eg_gjs_parent_component_properties = {
    droppable: false,
    copyable: false,
    propagate: ['droppable', 'copyable']
}
const eg_gjs_child_component_properties = {
    selectable: false,
    draggable: false,
    droppable: false,
    removable: false,
    copyable: false,
    propagate: ["draggable", "droppable", "removable", "copyable",],
}
const eg_gjs_child_component_deletable = {
    draggable: false,
    droppable: false,
    copyable: false,
    propagate: ["draggable", "droppable",  "copyable",],
}
const eg_gjs_hide_style_manager_parent_component_properties = {
    droppable: false,
    copyable: false,
    stylable: false,
    propagate: ['droppable', 'copyable', 'stylable']
}

<!-- Files Architecture Used in editor -->
1. **Homepage.htm(shaman-mirror\template\wl_admin\customize_website\homepage.html)** - The editor is initialized within the <script> section of homepage.html. Whenever changes are made to the component's content HTML or scripts, the corresponding template default JSON must also be updated to reflect those changes.

2. **Homepage.js(static\js\wl_admin\customize_website\homepage.js)** - This file contains GrapesJS events and other editor-specific functionalities required only within the editor environment. It is not needed for the actual homepage. If you need to make any JavaScript-related changes specifically for the editor, you can update this file.

3. **homepage_template_2_helper.js** - This file is responsible for previewing editor data on the homepage using the API: /api/v1/generic_handler?action=get_v2_homepage_customized_json&template=${template}.
It processes the JSON response by iterating over the components and dynamically creating corresponding HTML elements (e.g., <div>, <img>, etc.) based on their types. The rendered content is appended to both the homepage and the wl_admin preview mode (used in cases where the site is unpurchased or only the theme is purchased).
Additionally, the main homepage loader is shown and hidden based on the API call managed by this file.

4. **eg_template2_helper.js** - This file handles JavaScript functionality related to homepage components. It is used in three places as -
**Homepage_template_2_iframe.html, The preview iframe in wl_admin, The editor's canvas.** 
You can write scripts here that are specific to homepage components. There is no need to update the JSON data when making changes to this file.
Any functions or variables defined in eg_template2_helper.js must also be accessible in both Homepage_template_2_iframe.html (for Web and MWeb), and The iframe preview inside homepage.js (used in the editor)
This is necessary because the same preview functionality is shared between the editor and the non-editor preview modes.

5. **Homepage_template_2_iframe.html** - We can render the editor preview data inside the homepage_tempalte_2_iframe.html web and mweb. This file is liked to base.template. Currently we used the header footer data from base file.

6. **default jsons** - When we changes inside the component content html or scripts then we need to update related json. To apply that json run as default, we need to execute the script on local or staging or live to related template - 'util/general/insert_default_homepage_template_json_in_general_configurations.py'.
We heve multiple themes, which defaults json files as-
  1. - default_homepage_template_2_json(Educator)
  2. - default_homepage_template_3_json(Creator)
  3. - default_homepage_template_4_json(Yoga)
  4. - default_homepage_template_5_json(Music)
  5. - default_homepage_template_6_json(KT-5)