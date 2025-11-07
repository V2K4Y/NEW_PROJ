function template2HelperJsInit (data=null, template=null) {
    enableAutoAPICallsLoader();
    renderJsonData(data, template);
}

let is_onload_happened = false;
window.onload = function () {
    is_onload_happened = true;
};

function renderJsonData(data, template) {
    if (!data) {
        let url = `/api/v1/generic_handler?action=get_v2_homepage_customized_json&template=${template}`;
        $.get(url, function(resp) {
            // Fetch JSON data using AJAX GET request
            if(resp.status) {
                overall_elements = [];
                data = JSON.parse(resp.result.data);
                appendExportedData(data);
            } else {
                console.log("Something went wrong, try again later!");
            }
        }).fail(function() {
            console.log("Something went wrong");
        });
    } else {
        appendExportedData(data);
    }
}

function transformCustomCodeAnchors(html) {
    const temp_div = document.createElement('div');
    temp_div.innerHTML = html;

    temp_div.querySelectorAll('a[href]').forEach(anchor => {
        const href = anchor.getAttribute('href');
        const inner = anchor.innerHTML;
        const new_anchor = document.createElement('a');
        // Add required class and onclick
        new_anchor.setAttribute('onclick', `EG_GR_HELPER.redirectToL2Url('${href}')`);
        // Preserve all other original attributes except href and target
        for (const attr of anchor.attributes) {
            if (attr.name !== 'href' && attr.name !== 'target') {
                new_anchor.setAttribute(attr.name, attr.value);
            }
        }
        new_anchor.innerHTML = inner;
        anchor.replaceWith(new_anchor);
    });

    return temp_div.innerHTML;
}

function getCookie(key) {
    // Function to get the cookie value
    let key_value = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
    return key_value ? key_value[2].replace(/"/g, '') : null;
}

function appendExportedData(data){
    let overall_elements = [];
    function grapejsJsonToHTML(json) {
        const editor = grapesjs.init({ headless: true });
        const components = editor.addComponents(json);
        return components.map(cmp => cmp.toHTML()).join('');
    }

    // Helper function to recursively extract iframe src URLs along with their IDs
    function getDeepSrc(component, results = []) {
        // Check if the current component is an iframe (by type or tagName) and if it has a 'src' attribute (either directly or under 'attributes')
        if ((component.src || component.attributes?.src) && (component.type === 'iframe' || component.tagName === 'iframe')) {
            // Store the iframe's ID (if available) and its src URL in the results array
            results.push({
                id: component.attributes?.id || component.id || null,
                src: component.src || component.attributes?.src
            });
        }
        // Recursively traverse child components (if any) to find nested iframes
        if (component.components && component.components.length > 0) {
            for (const child of component.components) {
                getDeepSrc(child, results);
            }
        }
        // Return the collected iframe data (id and src)
        return results;
    }

    if (data === null || !data || data === '') {
        return;
    }
    let exported_data = data;
        // Append the style element to the head of DOM
        let style_element = document.createElement('style');
        style_element.innerHTML =  exported_data.style;
        document.head.appendChild(style_element);
        // Append the element to the body of DOM
        for (const parent_component_ds of exported_data.comps) {
            // Create a mapping of component types to corresponding element types
            const element_mapping = {
                'image': 'img',
                'video': 'iframe',
                'link': 'a',
                'map': 'iframe',
                'text': 'div',
                undefined: 'div',
                'custom-code': 'div'
            };
            // The parentElement.remove() property always removes its parent. Due to this, we added a separate parent for every component.
            let parent_element = document.createElement(element_mapping[parent_component_ds.type]);
            for (const attribute_name in parent_component_ds.attributes) {
                // Iterate through attribute_name of each parent component ds attributes.
                if (parent_component_ds.attributes.hasOwnProperty(attribute_name)) {
                    // set attributes into parent_element
                    parent_element.setAttribute(attribute_name, parent_component_ds.attributes[attribute_name]);
                }
            }
            // Some properties like "src" are not present inside "attributes" property of the component, but rather they lie outside.
            if (parent_component_ds.src) {
                parent_element.setAttribute("src", parent_component_ds.src);
            }
            // Some properties like "class" are not present inside "attributes" property of the component, but rather they lie outside.
            if (parent_component_ds.classes) {
                let class_names = parent_component_ds.classes.map(item => item.name).join(' ');
                parent_element.setAttribute("class", class_names);
            }
            if (parent_component_ds.components) {
                for (const component of parent_component_ds.components) {
                    // Iterate through components of each parent component
                    let tag_name = component.tagName;
                    if (!tag_name) {
                        // Set default tag name as 'div' if not provided
                        tag_name = 'div';
                    }
                    // Create HTML element based on component type
                    let child_element = document.createElement(tag_name);
                    if (component.components) {
                        // If component type is 'text', convert GrapeJS JSON to HTML. This is not the ideal way of doing things but currently we need to do it like this because of the way data is exported at the time of saving.
                        child_element.innerHTML = grapejsJsonToHTML(component);
                        // Selectively update iframe src only when changed because updating a YouTube iframe URL inside a GrapesJS custom code block was not reflecting on the homepage.
                        const deep_srcs = getDeepSrc(component);
                        deep_srcs.forEach(deep_item => {
                            // Skip if iframe doesn’t have an ID — we can’t target it reliably
                            if (!deep_item.id) return;
                            // Find the corresponding iframe in the rendered DOM using its ID
                            const target_iframe = child_element.querySelector(`iframe#${deep_item.id}`);
                            if (target_iframe) {
                                const old_iframe_src = target_iframe.getAttribute('src');
                                const new_iframe_src = deep_item.src;
                                // Only update if the source URL actually changed
                                if (old_iframe_src !== new_iframe_src) {
                                    // Update only if iframe src is changed
                                    target_iframe.setAttribute('src', new_iframe_src);
                                }
                            }
                        });
                        if( tag_name === 'title') {
                            const title_element = grapejsJsonToHTML(component);
                            // Create a wrapper div to parse string into DOM
                            const temp = document.createElement("div");
                            temp.innerHTML = title_element.trim();
                            // <title> element
                            const title_node = temp.firstChild;

                            // Remove old <title> if exists
                            const oldTitle = document.head.querySelector("title");
                            if (oldTitle) oldTitle.remove();

                            // Append the new <title>
                            document.head.appendChild(title_node);
                        }
                        if (getCookie("pextn") === '1' || getCookie("pextn") === '3') {
                            child_element.innerHTML = transformCustomCodeAnchors(child_element.innerHTML);
                        }
                        Array.from(child_element.querySelectorAll("div")).forEach( div => {
                            div.style.wordBreak = "break-word";
                        })
                        // Re-create script tag as "innerHTML" based script tag won't be exeucted
                        Array.from(child_element.querySelectorAll("script")).forEach( script_tag_old => {
                            const script_tag_new = document.createElement("script");
                            Array.from(script_tag_old.attributes).forEach( attr => {
                                script_tag_new.setAttribute(attr.name, attr.value) 
                            });
                            const script_text = document.createTextNode(script_tag_old.innerHTML);
                            script_tag_new.appendChild(script_text);
                            script_tag_old.parentNode.replaceChild(script_tag_new, script_tag_old);
                        });
                        if(tag_name !== 'title') {
                            // Don't add title tagname inside body div
                            parent_element.append(child_element)
                        }
                        // Remove the extra container tag that got created because it creates issue with native GrapeJS component like "row".
                        // Also for "replaceWith" to work, parent element needs to exists, and hence we can use it only after adding to parent element.
                        child_element.replaceWith(...child_element.childNodes);
                    } else if (component.content) {
                        // Otherwise, use the provided content for non-comment components.
                        if (component.type !== 'comment') {
                            child_element.style.wordBreak = "break-word";
                            child_element.innerHTML = component.content;
                        }
                        parent_element.append(child_element)
                    }
                }
            } else if (parent_component_ds.content) {
                parent_element.innerHTML = parent_component_ds.content;
            }
            overall_elements.push(parent_element);
            initTriggeredOnLoad = false;
        }
        // Append overall elements to the 'main' element in the document
        document.getElementById('main').append(...overall_elements);
        // Set all anchor tags inside #main to navigate in the parent, because the current page is inside an iframe.
        document.querySelectorAll('#main a').forEach(anchor => {
            const target = anchor.getAttribute('target');
            if (!target || target === '_self') {
                anchor.setAttribute('target', '_parent');
            }
        });
}

const is_wl_admin_iframe_case = (window.parent.location.href).includes('/wl_admin/');
let loader_triggered_on_page_laod = false;
const base_laoder_web = window.parent.document.getElementById("ajax_loading_base");
const base_laoder_mweb = window.parent.document.getElementById("ajax_loading_base_mobile");
function enableAutoAPICallsLoader() {
    function apiCallStart() {
        if (!loader_triggered_on_page_laod) {
            // Increment counter
            window.eg_dynamic_page_loader_counter += 1;
            // Show loader
            if (!is_wl_admin_iframe_case && !is_onload_happened) {
                if (base_laoder_web) {
                    base_laoder_web.style.display = "block";
                }
                if (base_laoder_mweb) {
                    base_laoder_mweb.style.display = "flex";
                }
            }
        }
    }

    function apiCallEnd() {
        // Decrement counter
        window.eg_dynamic_page_loader_counter -= 1;
        if (window.eg_dynamic_page_loader_counter === 0) {
            loader_triggered_on_page_laod = true;
            // Hide loader
            document.getElementById("ajax_loading_base").style.display = "none";
            // Hide Global Loader
            if(!is_wl_admin_iframe_case) {
                if (base_laoder_web) {
                    base_laoder_web.style.display = "none";
                }
                if (base_laoder_mweb) {
                    base_laoder_mweb.style.display = "none";
                }
            }
        }
    }

    // Define global loader counter
    window.eg_dynamic_page_loader_counter = 0;

    // Add interceptor for "XMLHttpRequest"
    const original_xhr = window.XMLHttpRequest;
    window.XMLHttpRequest = function() {
        const xhr_obj = new original_xhr();
        xhr_obj.addEventListener("readystatechange", function() {
            if(xhr_obj.readyState === 1) {
                apiCallStart();
            }
            if(xhr_obj.readyState === 4) {
                apiCallEnd();
            }
        }, false);
        return xhr_obj;
    }

    // Add interceptor for "fetch"
    const original_fetch = window.fetch;
    window.fetch = async (...args) => {
        let [resource, config] = args;
        apiCallStart();
        let response = await original_fetch(resource, config);
        // response interceptor
        response
            .clone()
            .text()
            .then(data => {
                apiCallEnd();
            }).catch(err => {
                console.error(err)
                apiCallEnd();
            });
        return response;
    };
    if (window.eg_dynamic_page_loader_counter === 0) {
        document.getElementById("ajax_loading_base").style.display = "none";
        // Remove trailing slash if it exists
        const href = window.parent.location.href.replace(/\/$/, '');
        const origin = window.parent.location.origin;
        // Hide Global laoder for customize extra pages case.
        if(!is_wl_admin_iframe_case && (href !== origin)) {
            if (base_laoder_web) {
                base_laoder_web.style.display = "none";
            }
            if (base_laoder_mweb) {
                base_laoder_mweb.style.display = "none";
            }
        }
    }
}

window.addEventListener('message', function(event) {
    if (event.data.type === 'response_message') {
        template2HelperJsInit(event.data.api_response);
    }
});