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

function appendExportedData(data){
    let overall_elements = [];
    function grapejsJsonToHTML(json) {
        const editor = grapesjs.init({ headless: true });
        const components = editor.addComponents(json);
        return components.map(cmp => cmp.toHTML()).join('');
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
                        parent_element.append(child_element)
                        // Remove the extra container tag that got created because it creates issue with native GrapeJS component like "row".
                        // Also for "replaceWith" to work, parent element needs to exists, and hence we can use it only after adding to parent element.
                        child_element.replaceWith(...child_element.childNodes);
                    } else if (component.content) {
                        // Otherwise, use the provided content
                        child_element.style.wordBreak = "break-word";
                        child_element.innerHTML = component.content;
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
}

function isMobile() {
    // Previously we were using the logic of inner width in this function to get the type of device, but that was creating issues because in case of Iframe width was loading after this function so it mobile UI was showing on the desktop.
    let check = false;
    // For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
    (function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
    return check;
}
const is_wl_admin_iframe_case = (window.parent.location.href).includes('/wl_admin/');
let loader_triggered_on_page_laod = false; 
function enableAutoAPICallsLoader() {
    function apiCallStart() {
        if (!loader_triggered_on_page_laod) {
            // Increment counter
            window.eg_dynamic_page_loader_counter += 1;
            // Show loader
            if (!is_wl_admin_iframe_case && !is_onload_happened) {
                if (!isMobile()) {
                    window.parent.document.getElementById("ajax_loading_base").style.display = "block";
                } else {
                    window.parent.document.getElementById("ajax_loading_base_mobile").style.display = "flex";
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
                if (!isMobile()) {
                    window.parent.document.getElementById("ajax_loading_base").style.display = "none";
                } else {
                    window.parent.document.getElementById("ajax_loading_base_mobile").style.display = "none";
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
            if (!isMobile()) {
                window.parent.document.getElementById("ajax_loading_base").style.display = "none";
            } else {
                window.parent.document.getElementById("ajax_loading_base_mobile").style.display = "none";
            }
        }
    }
}

window.addEventListener('message', function(event) {
    if (event.data.type === 'response_message') {
        template2HelperJsInit(event.data.api_response);
    }
});