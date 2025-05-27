# 🏗️ Homepage Components Architecture (GrapesJS)

This document outlines the **standard structure and implementation pattern** used for all `Homepage Components` in our GrapesJS integration.

---

## 📦 Block Definition Pattern

## All homepage blocks follow a consistent object structure.

## How to create block components -
``` js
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


🗂️ Files Architecture Used in Editor

1. homepage.html(shaman-mirror/template/wl_admin/customize_website/homepage.html)- 

The editor is initialized in the <script> section. Whenever component HTML or scripts are updated, ensure the default template JSON is also updated.



2. homepage.js(static/js/wl_admin/customize_website/homepage.js)- 

Contains GrapesJS events and functionalities specific to the editor (not needed for the homepage). Use this for editor-only JavaScript changes.

3. homepage_template_2_helper.js

  Handles previewing of editor data using the API:
    /api/v1/generic_handler?action=get_v2_homepage_customized_json&template=${template}

- Iterates over the component JSON and dynamically renders elements such as `<div>`, `<img>`, and more.
- Appends rendered content to both the homepage and wl_admin preview. <br />
- Controls loader visibility based on API responses.

4. eg_template2_helper.js OR eg_template2.css
Manages JavaScript functionality or of homepage components.
Used in:
  1. - homepage_template_2_iframe.html (Web & MWeb)
  2. - wl_admin preview iframe
  3. - GrapesJS editor canvas

  Note: No need to update the JSON for changes in these files.
  Any defined functions/variables must be accessible in all three contexts above.

5. **Homepage_template_2_iframe.html** -
  We can render the editor preview data inside the homepage_tempalte_2_iframe.html web and mweb. This file is liked to base.template. Currently we used the header footer data from base file.

6. **default jsons** - 
  When we changes inside the component content html or scripts then we need to update related json. To apply that json run as default, we need to execute the script on local or staging or live to related template - 'util/general/insert_default_homepage_template_json_in_general_configurations.py'.
  We heve multiple themes, which defaults json files as-
    1. - default_homepage_template_2_json(Educator)
    2. - default_homepage_template_3_json(Creator)
    3. - default_homepage_template_4_json(Yoga)
    4. - default_homepage_template_5_json(Music)
    5. - default_homepage_template_6_json(KT-5)

```