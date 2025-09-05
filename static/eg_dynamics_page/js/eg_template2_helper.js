EG_GR_HELPER = {
    vernacularTextContent: {},  
    // Global Variable
    api_client_meta_and_feature_for_homepage_cache: {},
    api_get_count_for_t2_cache: {},
    api_languages_map_cache: {},
    is_banner_data_func_called: false,
    is_live_class_data_func_called: false,
    is_video_course_data_func_called: false,
    is_elibrary_data_func_called: false,
    is_product_card_data_func_called: false,
    is_musthead_data_func_called: false,
    is_testseries_data_func_called: false,
    is_trending_exam_data_func_called: false,
    is_all_product_data_func_called: false,
    is_all_about_us_data_func_called: false,
    is_first_view_api_called: false,
    is_wl_admin_case: window.location.href.includes('/wl_admin/'),
    getCurrencySymbol: () => {
        let local_storage_data = localStorage.getItem('client_features_status');
        let currency_symbol = '₹';
        if (local_storage_data) {
            let features_data = JSON.parse(decodeURIComponent(local_storage_data));
            currency_symbol = 'currency_symbol' in features_data ? features_data['currency_symbol'] : '₹';
        }
        return currency_symbol;
    },
    calcPercentage: (original_price, current_price) => {
        return (((original_price - current_price) / original_price)*100).toFixed(0);
    },
    onElementVisible: (entries, observer, callback) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                if (typeof callback === "function") {
                    // Execute callback only once
                    callback();
                }
                // Optional: Stop observing after first trigger
                observer.unobserve(entry.target);
            }
        });
    },
    // Function to observe any element globally
    observeElement : (element, callback) => {
        if (element) {
            const observer = new IntersectionObserver((entries, observer) => {
                EG_GR_HELPER.onElementVisible(entries, observer, callback);
            }, {
                root: null, // Observe relative to the viewport
                threshold: .2 // Trigger when 100% of the element is visible
            });
            observer.observe(element);
        }
    },
    fetchEcatalogCountData: (callback) => {
        const cache_api_key = "/api/v1/ecatalog/L0?action=get_count_for_t2";
        // Check if data is already cached to avoid repeated API calls.
        if (EG_GR_HELPER.api_get_count_for_t2_cache[cache_api_key]) {
            // Use the cached response
            callback(EG_GR_HELPER.api_get_count_for_t2_cache[cache_api_key]);
            return;
        } else {
            // Make an API request if data is not cached
            const xhr = new XMLHttpRequest();
            xhr.open('GET', cache_api_key);
            xhr.onload = function () {
                if (xhr.status === 200) {
                    const resp = JSON.parse(xhr.responseText);
                    if (resp.status) {
                        // Store response in cache
                        EG_GR_HELPER.api_get_count_for_t2_cache[cache_api_key] = resp.result.data;
                        callback(resp.result.data);
                    } else {
                        console.error(resp.msg);
                    }
                } else {
                    console.error('Something went wrong');
                }
            };
            xhr.onerror = function () {
                console.error('Request error');
            };
            xhr.send();
        }
    },
    getClientMetaFeatureForHomepage: (callback) => {
        const cache_api_key = "/api/v1/generic_handler?action=get_client_meta_and_feature_for_homepage";
        // Check if data is already cached to avoid repeated API calls.
        if (EG_GR_HELPER.api_client_meta_and_feature_for_homepage_cache[cache_api_key]) {
            callback(EG_GR_HELPER.api_client_meta_and_feature_for_homepage_cache[cache_api_key]); // Use the cached response
            return;
        }
        // Make an API request if data is not cached.
        const xhr = new XMLHttpRequest();
        xhr.open('GET', cache_api_key);
        xhr.onload = function () {
            if (xhr.status === 200) {
                EG_GR_HELPER.api_client_meta_and_feature_for_homepage_cache[cache_api_key] = JSON.parse(xhr.responseText).result.data;
                callback(JSON.parse(xhr.responseText).result.data);
            } else {
                console.error('something went wrong');
            }
        };
        xhr.onerror = function () {
            console.error('Request error');
        };
        xhr.send();
    },
    // initialize language code
    getSelectedLanguageCode: () => {
        let language_code = EG_GR_HELPER.getCookie("lang");
        EG_GR_HELPER.getLanguageCode((lang_code_mapping) => {
            if (language_code in lang_code_mapping) {
                return language_code;
            } else {
               return 1;
            }
        })
        if (!language_code) {
            language_code = "1";
        }
        return language_code
    },
    // get vernacular text content
    getVernacularTextContent: (callback = null) => {
        if (Object.keys(EG_GR_HELPER.vernacularTextContent).length > 0) {
            // If vernacular text content has already been retrieved, return early.
            if (callback) callback();
            return;
        }
        let lang_code = EG_GR_HELPER.getSelectedLanguageCode();
        let json_file_path = '/static/json/final_static_text_json/homepage_template_2_iframe_' + lang_code + '.json';
        let vernacular_text_data = {};
        fetch(json_file_path)
            .then(response => {
                if (!response.ok) {
                    if (response.status === 404) {
                        return EG_GR_HELPER.getVernacularTextContent("1");
                    }
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                vernacular_text_data = response.json();
                vernacular_text_data.then((data)=> {
                    EG_GR_HELPER.vernacularTextContent = data;
                    if (callback) callback();
                })
            })
            .catch(error => console.error("Error fetching JSON:", error));
    },

    getCookie : (name) => {
        const value = `; ${document.cookie}`;
        const parts = value.split(`; ${name}=`);
        if (parts.length === 2) return parts.pop().split(';').shift();
    },
    
    updateAllRelevantShortCodes: () => {
        EG_GR_HELPER.fetchEcatalogCountData(function (data) {
            EG_GR_HELPER.getShortCodeVariables(data);
        })
    },
    getShortCodeVariables: (data) => {
        let currency_symbol = EG_GR_HELPER.getCurrencySymbol();
        let ft_allow_international_currency = currency_symbol !== '₹';
        let SHORT_CODES_DATA = {
            'total_exams': EG_GR_HELPER.convertToNumberSystem(data.exams_covered, ft_allow_international_currency),
            'total_questions_attempted': EG_GR_HELPER.convertToNumberSystem(data.questions_attempted, ft_allow_international_currency),
            'total_users': EG_GR_HELPER.convertToNumberSystem(data.users_month, ft_allow_international_currency),
            'total_tests_count': EG_GR_HELPER.convertToNumberSystem(data.tests_available, ft_allow_international_currency),
            'total_live_classes_courses': EG_GR_HELPER.convertToNumberSystem(data.products.total_live_classes_courses, ft_allow_international_currency),
            'total_video_courses': EG_GR_HELPER.convertToNumberSystem(data.products.total_video_courses, ft_allow_international_currency),
            'total_e_book_courses': EG_GR_HELPER.convertToNumberSystem(data.products.total_e_book_courses, ft_allow_international_currency),
        };
        const wrapper_element = document.querySelector('[data-gjs-type="wrapper"]') || document.querySelector('#main');
        if (wrapper_element) {
            // Function to replace placeholders in text
            function replacePlaceholders(node) {
                const regex = /\{(\w+)\}/g; // Match placeholders in the format {{key}}
                if (node.nodeType === Node.TEXT_NODE) {
                    // Replace all placeholders with corresponding values from SHORT_CODES_DATA
                    node.textContent = node.textContent.replace(regex, (sub_sting, key) => {
                        return SHORT_CODES_DATA[key] !== undefined ? SHORT_CODES_DATA[key] : sub_sting;
                    });
                } else {
                    // Recurse into child nodes if it's an element
                    node.childNodes.forEach(replacePlaceholders);
                }
            }
            // Observe changes in the wrapper_element content
            const observer = new MutationObserver((mutations) => {
                mutations.forEach((mutation) => {
                    if (mutation.type === 'childList' || mutation.type === 'subtree') {
                        // Replace placeholders in the updated content
                        replacePlaceholders(wrapper_element);
                        observer.disconnect();
                    }
                });
            });
    
            // Start observing the wrapper element for changes
            observer.observe(wrapper_element, {
                childList: true, // Watch for child elements added or removed
                subtree: true,   // Watch for changes in descendant nodes
            });

            // Initial replacement (in case the content is already present)
            if (wrapper_element.innerHTML.trim() !== '') {
                replacePlaceholders(wrapper_element);
                observer.disconnect(); // Disconnect immediately if content is already present
            }
        }
    },
    getLiveCoursesTabHtml: (node_tab_clicked, l1_id, callback) => {
        let form_data = new FormData();
        form_data.append('action', 'get_live_class_courses_with_l2_id');
        form_data.append('l1_id', l1_id);
        fetch("/api/v3/android/generic_handler", {
            "method": "POST",
            "body": form_data
        })
        .then(response => { return response.json(); })
        .then(resp => {
            EG_GR_HELPER.getLanguageCode((lang_code_mapping) => {
                if (resp.status) {
                    document.querySelector('.explore_all_product_tab_body').children[3].style.display = "none";
                    let temp_current_active_l1_courses_array = resp.result.data, final_html = "";
                    let current_active_l1_courses_array = [];
                    for (let data of temp_current_active_l1_courses_array) {
                        const parsed_data = data[3] ? JSON.parse(data[3]) : null;
                        const subjects = parsed_data && parsed_data.subjects ? parsed_data.subjects : '';
                        current_active_l1_courses_array.push({
                            course_id: data[0],
                            course_name: data[1],
                            lang_supported: data[2],
                            teachers: Object.values(subjects).length > 0 ? Object.values(subjects) : '',
                            course_logo_mobile: data[4],
                            course_logo_desktop: data[5],
                            course_start_date: data[6],
                            course_end_date: data[7],
                            class_count: data[8],
                            original_price: data[9],
                            current_price: data[10],
                            live_course_purchased: data[11],
                            live_course_free_status: data[12],
                            l2_id: data[13],
                            l2_name: data[14],
                            l2_url: EG_GR_HELPER.getL2PageUrl(data[13], data[14]) + "?lcco_id=" + data[0]
                        });
                    }
                    for (let live_course of current_active_l1_courses_array) {
                        let lang_code_symbol = lang_code_mapping[live_course.lang_supported].symbol;
                        let temp_html = EG_GR_HELPER.getLiveCoursesHtml(live_course, true, lang_code_symbol , true);
                        final_html += `<div class="col-xs-12 col-sm-12 col-md-6 col-lg-6 py-2"><div class="h-100 eg_gjs_card_hover_effect" style="box-shadow: -1.12px 1.12px 4.479px 0px rgba(0, 0, 0, 0.15); background: #FFF; border: 1px solid #FFF; border-radius: 8px; ${window.innerWidth < 992 ? 'padding: 10px' : 'padding: 15px'};">${temp_html}</div></div>`
                    }
                    let card_parent_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(2) .row")[0];
                    let ul_node_child_length = $(node_tab_clicked).parents(".explore_all_product_tab_body") .find("div.row:nth-child(3) div:nth-child(1)")[0].firstChild.nextElementSibling.children.length;
                    // Height of parent card is necessary if card is more than 2 in case of desktop and more than 1 in case of mobile.
                    const node_height = EG_GR_HELPER.isMobile() ? (current_active_l1_courses_array.length > 1 ? '290px' : 'auto') : ((ul_node_child_length <= 1 ? current_active_l1_courses_array.length > 3 :  current_active_l1_courses_array.length > 2) ? '715px' : 'auto');
                    // Apply the calculated height and maxHeight to the card parent node
                    node_height ? (card_parent_node.style.height = node_height, card_parent_node.style.maxHeight = node_height) : '';
                    let card_left_side_ul_list_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(1) ul")[0];
                    card_left_side_ul_list_node.style.maxHeight = EG_GR_HELPER.isMobile() ? '290px' : '715px';
                    card_parent_node.innerHTML = final_html;
                    EG_GR_HELPER.commonScriptExecutionFunction(card_parent_node);
                } else {
                    console.error(resp.msg);
                }
                if (callback) {
                    callback();
                }
            })
        }).catch(() => {
            console.error('Request error');
            if (callback) {
                callback();
            }
        });
    },
    getVideoCoursesTabHtml: (node_tab_clicked, l1_id, callback) => {
        let form_data = new FormData();
        form_data.append('action', 'get_video_courses_with_l2_id');
        form_data.append('l1_id', l1_id);
        fetch("/api/v3/android/generic_handler", {
            "method": "POST",
            "body": form_data
        }).then(response => { 
            return response.json(); 
        }).then(resp => {
            if (resp.status) {
                document.querySelector('.explore_all_product_tab_body').children[3].style.display = "none";
                let temp_current_active_l1_courses_array = resp.result.data, final_html = "";
                let current_active_l1_courses_array = [];
                for (let data of temp_current_active_l1_courses_array) {
                    current_active_l1_courses_array.push({
                        course_id: data[0],
                        course_name: data[1],
                        course_logo_mobile: data[2],
                        course_logo_desktop: data[3],
                        video_count: data[4],
                        original_price: data[5],
                        current_price: data[6],
                        validity: data[7],
                        video_course_purchased: data[8],
                        duration: data[9],
                        video_course_free_status: data[10],
                        l2_id: data[11],
                        l2_name: data[12],
                        l2_url: EG_GR_HELPER.getL2PageUrl(data[11], data[12]) + "?vdco_id=" + data[0]
                    });
                }
                for (let video_course of current_active_l1_courses_array) {
                    let temp_html = EG_GR_HELPER.getVideoCourseHtml(video_course, true, true);
                    final_html += `<div class="col-xs-12 col-sm-12 col-md-6 col-lg-6 py-2"><div class="h-100 eg_gjs_card_hover_effect" style=" box-shadow: -1.12px 1.12px 4.479px 0px rgba(0, 0, 0, 0.15); background: #FFF; border: 1px solid #FFF; border-radius: 8px; ${window.innerWidth < 992 ? 'padding: 10px;' : 'padding: 15px'};">${temp_html}</div></div>`
                }
                let card_parent_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(2) .row")[0];
                let ul_node_child_length = $(node_tab_clicked).parents(".explore_all_product_tab_body") .find("div.row:nth-child(3) div:nth-child(1)")[0].firstChild.nextElementSibling.children.length;
                // Height of parent card is necessary if card is more than 2 in case of desktop and more than 1 in case of mobile.
                const node_height = EG_GR_HELPER.isMobile() ? (current_active_l1_courses_array.length > 1 ? '290px' : 'auto') : ((ul_node_child_length <= 1 ? current_active_l1_courses_array.length > 3 : current_active_l1_courses_array.length > 2) ? '715px' : 'auto');
                // Apply the calculated height and maxHeight to the card parent node
                node_height ? (card_parent_node.style.height = node_height, card_parent_node.style.maxHeight = node_height) : '';
                let card_left_side_ul_list_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(1) ul")[0];
                card_left_side_ul_list_node.style.maxHeight = EG_GR_HELPER.isMobile() ? '290px' : '715px';
                card_parent_node.innerHTML = final_html;
                EG_GR_HELPER.commonScriptExecutionFunction(card_parent_node);
            } else {
                console.error(resp.msg);
            }
            if (callback) {
                callback();
            }
        }).catch(() => {
            console.error('Request error');
            if (callback) {
                callback();
            }
        });
    },
    getELibraryTabHtml: (node_tab_clicked, l1_id, callback) => {
        let form_data = new FormData();
        form_data.append('action', 'get_ebook_courses_with_l2_id');
        form_data.append('l1_id', l1_id);
        fetch("/api/v3/android/generic_handler", {
            "method": "POST",
            "body": form_data
        })
        .then(response => { return response.json(); })
        .then(resp => {
            if (resp.status) {
                document.querySelector('.explore_all_product_tab_body').children[3].style.display = "none";
                let temp_current_active_l1_courses_array = resp.result.data, final_html = "";
                let current_active_l1_courses_array = [];
                for (let data of temp_current_active_l1_courses_array) {
                    current_active_l1_courses_array.push({
                        course_id: data[0],
                        course_name: data[1],
                        course_logo_mobile: data[2],
                        course_logo_desktop: data[4],
                        ebook_count: data[3],
                        original_price: data[5],
                        current_price: data[6],
                        is_ebook_purchased: data[7],
                        e_book_course_free_status: data[8],
                        l2_id: data[9],
                        l2_name: data[10],
                        l2_url: EG_GR_HELPER.getL2PageUrl(data[9], data[10]) + "?ebco_id=" + data[0]
                    });
                }
                for (let ebooks of current_active_l1_courses_array) {
                    let temp_html = EG_GR_HELPER.getELibraryCourseHtml(ebooks, true, true);
                    final_html += `<div class="col-xs-12 col-sm-12 col-md-6 col-lg-6 py-2"><div class="h-100 eg_gjs_card_hover_effect" style="box-shadow: -1.12px 1.12px 4.479px 0px rgba(0, 0, 0, 0.15); background: #FFF; border: 1px solid #FFF; border-radius: 8px; ${window.innerWidth < 992 ? 'padding: 10px;' : 'padding: 15px'};">${temp_html}</div></div>`
                }
                let card_parent_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(2) .row")[0];
                let ul_node_child_length = $(node_tab_clicked) .parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(1)")[0].firstChild.nextElementSibling.children.length;
                // Height of parent card is necessary if card is more than 2 in case of desktop and more than 1 in case of mobile.
                const node_height = EG_GR_HELPER.isMobile() ? (current_active_l1_courses_array.length > 1 ? '290px' : 'auto') : ((ul_node_child_length <= 1 ? current_active_l1_courses_array.length > 3 : current_active_l1_courses_array.length > 2) ? '715px' : 'auto');
                // Apply the calculated height and maxHeight to the card parent node
                node_height ? (card_parent_node.style.height = node_height, card_parent_node.style.maxHeight = node_height) : '';
                let card_left_side_ul_list_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(1) ul")[0];
                card_left_side_ul_list_node.style.maxHeight = EG_GR_HELPER.isMobile() ? '290px' : '715px';
                card_parent_node.innerHTML = final_html;
                EG_GR_HELPER.commonScriptExecutionFunction(card_parent_node);
            } else {
                console.error(resp.msg);
            }
            if (callback) {
                callback();
            }
        }).catch(() => {
            console.error('Request error');
            if (callback) {
                callback();
            }
        });
    },
    getTestSeriesTabHtml: (node_tab_clicked, l1_id, callback) => {
        let form_data = new FormData();
        form_data.append('action', 'get_testseries_data_with_l1_id');
        form_data.append('l1_id', l1_id);
        fetch("/api/v3/android/generic_handler", {
            "method": "POST",
            "body": form_data
        })
        .then(response => { return response.json(); })
        .then(resp => {
            if (resp.status) {
                document.querySelector('.explore_all_product_tab_body').children[3].style.display = "none";
                let temp_current_active_l1_courses_array = resp.result.data, final_html = "";
                let current_active_l1_courses_array = [];
                for (let data of temp_current_active_l1_courses_array) {
                    current_active_l1_courses_array.push({
                        course_id: data[0],
                        exam_name: data[1],
                        image_url: data[2],
                        total_tests_count: data[3],
                        l2_url: EG_GR_HELPER.getL2PageUrl(data[0], data[1])
                    });
                }
                for (let testseries of current_active_l1_courses_array) {
                    let temp_html = EG_GR_HELPER.getTestseriesCourseHtml(testseries, true);
                    final_html += `<div class="col-xs-12 col-sm-12 col-md-6 col-lg-4 py-1"><div class="w-100" style="margin-bottom: 1.4%; border-radius: 8px; ${window.innerWidth < 992 ? 'padding-top: 10px; padding-bottom: 10px;' : ''};">${temp_html}</div></div>`
                }
                let card_parent_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(2) .row")[0];
                // Height of parent card is necessary if card is more than 2 in case of desktop and more than 1 in case of mobile.
                const node_height = EG_GR_HELPER.isMobile() ? (current_active_l1_courses_array.length > 1 ? '440px' : 'auto') : (current_active_l1_courses_array.length > 6 ? '655px' : 'auto');
                // Apply the calculated height and maxHeight to the card parent node
                node_height ? (card_parent_node.style.height = node_height, card_parent_node.style.maxHeight = node_height) : '';
                let card_left_side_ul_list_node = $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(1) ul")[0];
                card_left_side_ul_list_node.style.maxHeight = EG_GR_HELPER.isMobile() ? '440px' : '655px';
                $(node_tab_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(2) .row")[0].innerHTML = final_html;
                EG_GR_HELPER.commonScriptExecutionFunction(card_parent_node);
            } else {
                console.error(resp.msg);
            }
            if (callback) {
                callback();
            }
        })
        .catch(() => {
            console.error('Request error');
            if (callback) {
                callback();
            }
        });
    },
    encodeDataToString: (custom_object) => {
        let json_str = JSON.stringify(custom_object);
        // We need to escape the UTF-8 sequences as "btoa" only deals with ASCII
        return btoa(unescape(encodeURIComponent(json_str)));
    },
    decodeStringToObject: (str) => {
        let json_str = decodeURIComponent(escape(atob(str)));
        return JSON.parse(json_str);
    },
    getPackagesData: (lebel_node, package_id, package_data) => {
        let decoded_pkg_data = EG_GR_HELPER.decodeStringToObject(package_data);
        lebel_node.parentElement.parentElement.nextElementSibling.style.display = "block";
        if (package_id) {
            let packages_html_string = '';
            for (let pkg_data of decoded_pkg_data) {
                packages_html_string += `
                    <div style="color: #298ed6 !important; background: #effdfe !important; border: 1px solid #69d4e6 !important; border-radius: 4px; padding: 0 11px 0 11px; margin-bottom: 5px;">
                        <div title="${pkg_data[0]}" style="font-family: 'Poppins'; font-weight: 600; font-size: 16px;  margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${pkg_data[0]}</div>
                        <div style="font-family: 'Poppins'; font-size: 14px;font-weight: 500; margin-top: 2px; margin-bottom: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${pkg_data[1].join(', ')}</div>
                    </div>`
            }
            let packages_unlock_button_string = `<button class="btn btn-primary center-block" style="background: #43c45f; border: 1px solid #43c45f; margin:10px 0px; padding: 7px 11px; color: #fff; font-family: 'Poppins'; font-size: 21px; outline: none;" type="button">Unlock now</button>`;
            lebel_node.parentElement.parentElement.nextElementSibling.firstElementChild.innerHTML = packages_html_string;
            lebel_node.parentElement.parentElement.nextElementSibling.firstElementChild.nextElementSibling.innerHTML = packages_unlock_button_string;
        }
    },
    activationKeyFunctions: (mode, extra_args) => {
        if (mode === 1) {
            const submit_node = extra_args;
            let req_body = JSON.stringify({coupon: submit_node.previousElementSibling.firstElementChild.value.toLocaleLowerCase()});
            submit_node.previousElementSibling.firstElementChild.value = "";
            fetch("/api/v1/packageActivationCodeAjax", {
                "method": "POST",
                "body": req_body
            })
            .then(response => {return response.json(); })
            .then(resp => {
                if (resp.status) {
                    fetch(resp.result.data)
                    .then(response => {return response.json(); })
                    .then(data => {
                            let eg_activation_key_packages_node = submit_node.closest('.modal-body').querySelector(".eg_activation_key_packages");
                            eg_activation_key_packages_node.previousElementSibling.style.display = "none";
                            eg_activation_key_packages_node.style.display = "block";
                            let packages_html_string = '';
                            for (let coupon_data of data) {
                                packages_html_string += 
                                    `<li class="eg_gjs_unlock_test_open" style="padding: 7px 0 2px 0; display: block; margin: 4px 3px 4px; border-radius: 10px; padding: 4px 5px; cursor: pointer;">
                                        <input type='radio' value='${coupon_data[1]}' name='coupon_radio_'/>
                                        <label class="label" for="${'radio'+ coupon_data[1]}" onclick="EG_GR_HELPER.getPackagesData(this, '${coupon_data[1]}', '${EG_GR_HELPER.encodeDataToString(coupon_data[2])}')" style="cursor: pointer; background-color: #f6f6f6 !important; border: 1px solid #d7d7d7; border-radius: 5px; padding: 11px 11px !important; color: #000000; width: 100%;">
                                            <h4 style="font-size: 16px; font-family: 'Poppins'; margin-bottom: 0px;" title="${coupon_data[0]}">${coupon_data[0]}</h4>
                                        </label>
                                    </li>`
                            }
                            eg_activation_key_packages_node.querySelector("ul").innerHTML = packages_html_string;
                    })
                    .catch(() => {
                        console.error('Request error');
                    })
                } else {
                    console.error(resp.msg);
                }
            }).catch(() => {
                console.error('Request error');
            });
        } else if (mode === 2) {
            const cross_node = extra_args;
            // Empty the contents of the modal that got filled after activiton key was entered
            let eg_activation_key_packages_node = cross_node.closest('.modal-dialog').querySelector(".eg_activation_key_packages");
            eg_activation_key_packages_node.style.display = "none";
            eg_activation_key_packages_node.previousElementSibling.style.display = "block";
            let ul_node = eg_activation_key_packages_node.querySelector("ul");
            ul_node.innerHTML = "";
            ul_node.nextElementSibling.style.display = "none";
        }
    },
    getClientFeatureDataForLocalStorage: (callback) => {
        function getLocalStorageByName(session_name) {
            local_storage_data = localStorage.getItem(session_name); // Get local storage data from local storage
            if (local_storage_data) {
                return local_storage_data
            }
            return null;
        }

        const client_features_value = getLocalStorageByName('client_features_status');
        if (client_features_value != null) {
            callback(JSON.parse(client_features_value));
        } else {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', "/api/v1/generic_handler?action=get_website_features_status");
            xhr.onload = function () {
                if (xhr.status === 200) {
                    const resp = JSON.parse(xhr.responseText);
                    if(resp.status) {
                        let api_response_data = resp.result.data;
                        // set client feature status cookie into loca storage
                        localStorage.setItem('client_features_status', JSON.stringify(api_response_data));
                        callback(api_response_data);
                    } else {
                        console.log(resp.msg);
                    }
                } else {
                    console.error('something went wrong');
                }
            };
            xhr.onerror = function () {
                console.error('Request error');
            };
            xhr.send();
        }
    },
    slideToExploreAllProducts: (product_name) => {
        // Enable the 'explore all products' click so that clicked product will become active.
        $('.explore_all_product_tab_body .row:nth-child(1) ul li[name="' + product_name + '"]').click();
        // Scroll the content upto 'explore all products'.
        let offset_top = document.getElementsByClassName('explore_all_product_container')[0].offsetTop;
        document.documentElement.style.scrollBehavior = 'smooth';
        document.body.scrollTop = offset_top;
        let msg_parent = {
            'if_action': 'scroll_top',
            'scroll_position': offset_top
        };
        parent.postMessage(msg_parent, '*');
    },
    getRandomId: () => {
        return "x" + Math.random().toString(36).substr(2, 6);
    },
    getLanguageCode: (callback) => {
        const cache_api_key = "/static/json/languages_map.json";
         // Check if data is already cached to avoid repeated API calls.
        if (EG_GR_HELPER.api_languages_map_cache[cache_api_key]) {
            callback(EG_GR_HELPER.api_languages_map_cache[cache_api_key]); // Use the cached response
            return;
        } else {
            // Make an API request if data is not cached.
            const xhr = new XMLHttpRequest();
            xhr.open('GET', cache_api_key);
            xhr.onload = function () {
                if (xhr.status === 200) {
                    EG_GR_HELPER.api_languages_map_cache[cache_api_key] = JSON.parse(xhr.responseText);
                    callback(JSON.parse(xhr.responseText));
                } else {
                    console.error('something went wrong');
                }
            };
            xhr.onerror = function () {
                console.error('Request error');
            };
            xhr.send();
        }
    },
    redirectToL2Url: (redirect_url) => {
        if (!window.location.href.includes('/wl_admin/') && window.location.href !== 'about:srcdoc') {
            window.location.href = redirect_url;
        }
        let msg_parent = {
            'if_action': 'redirect_url',
            'redirect_url': redirect_url
        };
        parent.postMessage(msg_parent, '*');
    },
    convertToNumberSystem: (number, ft_allow_international_currency) => {
        if (ft_allow_international_currency) {
            // Convert count into international number system format
            if (number > 1000000000) {
                number = Math.floor(number / 1000000000);
                number = String(number) + " " + EG_GR_HELPER.vernacularTextContent['count_text'][0];
            }
            else if (number > 1000000) {
                number = Math.floor(number / 1000000);
                number = String(number) + " " + EG_GR_HELPER.vernacularTextContent['count_text'][1];
        }
            else if (number) {
                number = number.toLocaleString('en-US');
            }
        } else {
            // Convert count into indian number system format
            if (number > 10000000) {
                number = Math.floor(number / 10000000);
                number = String(number) + " " + EG_GR_HELPER.vernacularTextContent['count_text'][2];
            }
            else if (number > 100000) {
                number = Math.floor(number / 100000);
                number = String(number) + " " + EG_GR_HELPER.vernacularTextContent['count_text'][3];
            }
            else if (number) {
                number = number.toLocaleString('en-IN');
            }
        }
        return number;
    },
    formatDuration: (given_time_in_seconds) => {
        let given_time = '';
		if(given_time_in_seconds < 60) {
			given_time = (given_time_in_seconds === 1) ? '1 ' + EG_GR_HELPER.vernacularTextContent['time_text'][0] : Math.floor(given_time_in_seconds) + ' ' + EG_GR_HELPER.vernacularTextContent['time_text'][1];
		}else {
			let minutes = Math.floor(given_time_in_seconds / 60);
            if (minutes > 50 && minutes % 50 !== 0) {
                minutes = `${parseInt(minutes / 50) * 50}+`
            }
            given_time = (minutes === 1) ? '1 ' + EG_GR_HELPER.vernacularTextContent['time_text'][2] : minutes + ' ' + EG_GR_HELPER.vernacularTextContent['time_text'][3];
		}
		return given_time;
    },
    giveStyleToElement: () => {
        let language_code = EG_GR_HELPER.getSelectedLanguageCode();
        if (language_code === '15') {
            setTimeout(() => {
                document.querySelectorAll('.carousel-control-prev-icon').forEach((element) => {
                    element.style.transform = 'rotate(180deg)';
                });
                document.querySelectorAll('.carousel-control-next-icon').forEach((element) => {
                    element.style.transform = 'rotate(180deg)';
                });
                document.querySelectorAll('.start_button_parent_style img').forEach((element) => {
                    element.style.transform = 'scaleX(-1)'; 
                });
                document.querySelectorAll('.card_content').forEach((element) => {
                    element.firstElementChild.style.left = 'auto';
                    element.firstElementChild.style.right = '10px';
                });
                document.querySelectorAll('.card_content button').forEach((element) => {
                    element.style.right = 'auto';
                    element.style.left = '10px';
                });
                document.querySelectorAll('.batch_date').forEach((element) => {
                    element.style.display = 'flex';
                })
                // Lead form phone input as per rtl
                $('.iti--allow-dropdown .iti__flag-container').css({"right": 0, "left": "auto"});
                $('.iti__country-list').css("text-align", "right");
                $('#phone_no').css({"padding-left": 0, "padding-right": "40px"});
            }, 800);
        }
    },
},

EG_GR_HELPER = {
    ...EG_GR_HELPER,
    isMobile : function() {
        // Previously we were using the logic of inner width in this function to get the type of device, but that was creating issues because in case of Iframe width was loading after this function so it mobile UI was showing on the desktop.
        let check = false;
        // For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
        (function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
        return check;
    },
    getCookieValueByName: (cookie_name) => {
        // Split cookie string and get all individual name=value pairs in an array
        let cookie_arr = document.cookie.split(";");
        // Loop through the array elements
        for (let i = 0; i < cookie_arr.length; i++) {
            let cookie_pair = cookie_arr[i].split("=");
            // Removing whitespace at the beginning of the cookie name and compare it with the given string
            if (cookie_name == cookie_pair[0].trim()) {
                // Decode the cookie value and return
                return decodeURIComponent(cookie_pair[1]);
            }
        }
        // Return null if not found
        return null;
    },
    seoTransform : (exam_name) => {
        // To format the L2 name.
        // Keeping only alphabets, numbers and space
        let t1 = exam_name.replace(/[^a-zA-Z0-9 /]/g, '');
        // Remove consecutive space
        let t2 = t1.replace(/\s+/g, ' ').trim();
        // (Converting space and '/' to '-') and (Converting overall to lowercase)
        let t3 = t2.replace(/[ /]/g, '-').toLowerCase();
        return t3;
    },
    getL2PageUrl: (l2_id, l2_name) => {
        return "/tests/" + l2_id + "/" + EG_GR_HELPER.seoTransform(l2_name);
    },
    getLiveCoursesHtml : function(live_course_data, is_mobile, lang_code_symbol, explore_all_product_case=false) {
        function dateConversion(input_date_data) {
            if (/Mac|iPhone|iPad|iPod/.test(navigator.userAgent)) {
                // To support date on old iOS versions
                input_date_data = input_date_data.replace(' ', 'T');
            }
            // For conversion date into like June 9 2024
            const input_date = new Date(input_date_data).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
            const date_parts = input_date.split(' ');
            const day = date_parts[1].slice(0, -1);
            const month = date_parts[0];
            const year = date_parts[2];
            const formatted_date = `${day} ${month} ${year}`;
            return formatted_date;
        }
        const currency_symbol = EG_GR_HELPER.getCurrencySymbol();
        let image_url = '';
        let original_price = live_course_data.original_price;
        let current_price = live_course_data.current_price;
        if(live_course_data.course_logo_desktop === null && live_course_data.course_logo_mobile) {
            image_url = live_course_data.course_logo_mobile;
        } else if (live_course_data.course_logo_mobile === null && live_course_data.course_logo_desktop) {
            image_url = live_course_data.course_logo_desktop;
        } else {
            image_url = is_mobile ? live_course_data.course_logo_mobile : live_course_data.course_logo_desktop;
        }
        let conditional_height_css = '';
        let conditional_ellipsis_css = ''

        if (explore_all_product_case) {
            conditional_height_css = window.innerWidth > 992 ? 'margin-bottom: 10px;' : 'margin-bottom: 10px; margin-top: 15px;'; 
            conditional_ellipsis_css = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
        }

        let pricing_html = '';
        EG_GR_HELPER.getClientFeatureDataForLocalStorage((api_response_data) => {
            if (!('ft_hide_packages' in api_response_data)) {
                pricing_html = `
                <div class="d-flex align-items-center  w-100 ${is_mobile ? 'justify-content-center' : ''}" style="margin-top: 5px;">
                    <div class="price d-flex align-items-center" style="margin: 0 4px;">
                        ${
                            live_course_data.live_course_free_status
                            ? `<div style="font-weight: 700; font-size: 12px; color: #FFFFFF; background: #07C269; border-radius: 4.5px; text-align: center; padding: 2px 4px; font-family: 'Poppins';">${EG_GR_HELPER.vernacularTextContent['product_text'][10]}</div>`
                            : `<div style="color: #3B4A54; font-size: 16px; font-weight: 700; font-family: 'Poppins'; margin-inline-end:5px;"><span style="font-family: 'Inter';">${currency_symbol}</span>${current_price.toLocaleString('en-IN')}</div>
                                ${live_course_data.original_price !== live_course_data.current_price
                                    ? `<s style="color: #3B4A54; ${is_mobile ? 'font-size: 12px' : 'font-size: 14px'}; font-family: 'Poppins'; font-weight: 500; text-decoration: line-through; word-wrap: break-word"><span style="font-family: 'Inter';">` + currency_symbol + `</span>` + original_price.toLocaleString('en-IN') +`</s>
                                        <div style="font-weight: 700; ${is_mobile ? 'font-size: 12px' : 'font-size: 14px'}; color: #FFFFFF; background: #07C269; border-radius: 4.5px; text-align: center; padding: 2px 4px; margin-inline-start: 20px; font-family: 'Poppins'; "> ${EG_GR_HELPER.calcPercentage(live_course_data.original_price, live_course_data.current_price)}<span>% ${EG_GR_HELPER.vernacularTextContent['product_text'][7]}</span></div>`
                                    : ''
                            }`
                        }
                    </div>
                </div>`;
            }
        });
        let live_course_html = `
            <div class="row" style="${is_mobile ? 'flex-flow: column-reverse' : '' }">
                <div class="col-xs-12 col-sm-12 col-md-12 col-lg-5 align-self-center ${is_mobile ? 'text-center' : ''} ${explore_all_product_case ? 'w-100':''}">
                    <div style="width: 100%;">
                        <div style="font-family: 'Poppins'; font-style: normal; font-weight: 600; ${is_mobile ? 'font-size: 16px' : 'font-size: 24px'}; margin: 5px 0px; ${conditional_ellipsis_css}" title="${is_mobile ? live_course_data.course_name : ''}">${live_course_data.course_name}</div>
                        <div class="d-flex ${is_mobile ? 'justify-content-center' : ''}">
                            <div style="background: #FFC224; border-radius: 3.20px; padding:2px 8px; border: 1px #FFC224 solid; color: #282828;${is_mobile ? 'font-size: 13px' : 'font-size: 16px'}; font-family: Poppins; font-weight: 500;">
                                <img src="/static/eg_dynamics_page/images/classes_icon.png" width="14" height="14" alt="icon"/>
                                <span style="margin:0 3px; font-weight: 600;">${live_course_data.class_count}</span>${live_course_data.class_count > 1 ? EG_GR_HELPER.vernacularTextContent['product_text'][1] : EG_GR_HELPER.vernacularTextContent['product_text'][0]}
                            </div>
                            <div class="align-self-center" style="padding: 2px 8px; margin-inline-start: 5px; font-family: 'Poppins'; font-style: normal; font-weight: 500; line-height: normal; ${is_mobile ? 'font-size: 12px' : 'font-size: 16px'}; border-radius: 4px; background: #07C269; color: white;">` + lang_code_symbol +`</div>
                        </div>
                        ${live_course_data.teachers.length > 1 
                            ? `<div style="${is_mobile ? 'font-size: 13px' : 'font-size: 14px'}; font-family: 'Poppins'; ${is_mobile ? 'margin: auto' : ''}; font-weight: 400 !important; margin-top: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 15em;">
                            <span style="font-weight: 600;">Teachers: </span><span"> ${live_course_data.teachers[0][1]}</span>&nbsp;${live_course_data.teachers.length > 1 
                                    ? `<span>+${live_course_data.teachers.length-1}</span>more` 
                                    : ''
                                } 
                            </div>`
                            : ''
                        } 
                        <div style="color: #3B4A54; ${is_mobile ? 'font-size: 13px' : 'font-size: 14px'}; font-family: 'Poppins'; margin-top: 16px;" class="batch_date">
                            <span style="font-weight: 600;">${EG_GR_HELPER.vernacularTextContent['product_text'][6]}&nbsp;</span>
                            <span">${dateConversion(live_course_data.course_start_date)}</span> ${EG_GR_HELPER.vernacularTextContent['time_text'][4]} <span> ${dateConversion(live_course_data.course_end_date)}</span>
                        </div>
                        ${pricing_html}
                    </div>
                </div>
                <div class="col-xs-12 col-sm-12 col-md-12 col-lg-7 align-self-center mb-2 img_background_loader ${explore_all_product_case ? 'w-100':''}">
                    <div onclick="EG_GR_HELPER.redirectToL2Url('${live_course_data.l2_url}')" style="${conditional_height_css} max-width: 629px; width: 100%; display: block; margin: auto; border-radius: 8px; overflow: hidden; cursor: pointer;">
                        <div style="background: linear-gradient(360deg, rgba(0, 0, 0, 0.1) 100%, rgba(0, 0, 0, 0.759325) 0.44%, rgba(0, 0, 0, 0.016376) 100.6%, rgba(0, 0, 0, 0) 100%); border-radius: 8px; height: 100%; display: flex; flex-direction: column; justify-content: end; position: relative;">
                        <div class="img_container">
                            <img class="main_image_img" width="100%" height="100%" src="${image_url}" loading="lazy">
                            <img class="bleed_blur_img" width="100%" height="100%" src="${image_url}" loading="lazy">
                        </div>    
                        <div class="row ${explore_all_product_case ? 'd-none':''}">
                                <div class="col-12 card_content">
                                    <div style="position: absolute; top: 10px; left: 10px; z-index: 999; padding: 2px 8px; background: #DDDDDD; border: 1px solid #a3aaaf; border-radius: 4px; max-width: 80%;">
                                        <div style="color: #787878; font-size: 14px; font-family: 'Poppins'; font-weight: 700;">${live_course_data.l2_name}</div>
                                    </div>
                                    <button style="font-size: 12px; color: #B40000; z-index: 999; border: 1.27631px solid #B40000; padding-inline-start: 2px !important; font-family: 'Poppins'; font-weight: 700; border-radius: 5px; position: absolute; top: 10px; right: 10px;"><span><img src="/static/eg_dynamics_page/images/live_icon.gif" style="height: 0.8em; margin-inline-end: 2px"></span>${EG_GR_HELPER.vernacularTextContent['product_text'][9]}</button>
                                    <div class="start_button_parent_style" style="display: flex; justify-content: center; z-index: 999; align-items: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; height: 66px; padding: 0px 10px; color: white; font-size: 18px; font-family: 'Poppins'; font-weight: 600; background: #000000; opacity: 0.8; word-wrap: break-word">
                                        ${EG_GR_HELPER.vernacularTextContent['product_text'][8]} &nbsp; <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${live_course_data.course_name}">${live_course_data.course_name}</span><img style="margin-inline-start: 12px;" src="/static/eg_dynamics_page/images/vector_arrow.png" alt="arrow"/>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <script>
                EG_GR_HELPER.restructureProductTabs(0, "${live_course_data.l2_name}");
            </script>`;
        return live_course_html;
    },
    getVideoCourseHtml : function(video_course_data, is_mobile, explore_all_product_case=false) {
        let image_url = '';
        if(video_course_data.course_logo_desktop === null && video_course_data.course_logo_mobile) {
            image_url = video_course_data.course_logo_mobile;
        } else if (video_course_data.course_logo_mobile === null && video_course_data.course_logo_desktop) {
            image_url = video_course_data.course_logo_desktop;
        } else {
            image_url = is_mobile ? video_course_data.course_logo_mobile : video_course_data.course_logo_desktop;
        }
        let original_price = video_course_data.original_price;
        let current_price = video_course_data.current_price;
        let conditional_height_css = '';
        let conditional_ellipsis_css = ''
        if (explore_all_product_case) {
            conditional_height_css = window.innerWidth > 992 ? 'margin-bottom: 10px;' : 'margin-bottom: 10px; margin-top: 15px;'; 
            conditional_ellipsis_css = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
        }
        const currency_symbol = EG_GR_HELPER.getCurrencySymbol();
        
        let pricing_html = '';
        EG_GR_HELPER.getClientFeatureDataForLocalStorage((api_response_data) => {
            if (!('ft_hide_packages' in api_response_data)) {
                pricing_html = `
                    <div class="d-flex align-items-center  w-100 ${is_mobile ? 'justify-content-center' : ''}" style="margin-top: 5px;">
                        <div class="price d-flex align-items-center" style="margin: 0 4px;">
                            ${
                                video_course_data.video_course_free_status
                                ?   `<div style="font-weight: 700; font-size: 12px; color: #FFFFFF; background: #07C269; border-radius: 4.5px; text-align: center; padding: 2px 4px; font-family: 'Poppins';">${EG_GR_HELPER.vernacularTextContent['product_text'][10]}</div>`
                                :   `<div style="color: #3B4A54; font-size: 16px; font-weight: 700; font-family: 'Poppins'; margin-inline-end:5px;"><span style="font-family: 'Inter';">${currency_symbol}</span>${current_price.toLocaleString('en-IN')}</div>
                                    ${video_course_data.original_price !== video_course_data.current_price
                                        ? `<s style="color: #3B4A54; ${is_mobile ? 'font-size: 12px' : 'font-size: 14px'}; font-family: 'Poppins'; font-weight: 500; text-decoration: line-through; word-wrap: break-word"><span style="font-family: 'Inter';">` + currency_symbol + `</span>` + original_price.toLocaleString('en-IN') +`</s>
                                            <div style="font-weight: 700; ${is_mobile ? 'font-size: 12px' : 'font-size: 14px'}; color: #FFFFFF; background: #07C269; border-radius: 4.5px; text-align: center; padding: 2px 4px; margin-inline-start: 20px; font-family: 'Poppins'; "> ${EG_GR_HELPER.calcPercentage(video_course_data.original_price, video_course_data.current_price)}<span>% ${EG_GR_HELPER.vernacularTextContent['product_text'][7]}</span></div>`
                                        : ''
                                    }`
                            }
                        </div>
                    </div>`;
            }
        });
       
        let video_course_html = `
        <div class="row">
                <div class="col-xs-12 col-sm-12 col-md-12 col-lg-7 align-self-center mb-2 img_background_loader ${explore_all_product_case ? 'w-100':''}"">
                    <div onclick="EG_GR_HELPER.redirectToL2Url('${video_course_data.l2_url}')" style="${conditional_height_css} max-width: 629px; width: 100%; display: block; margin: auto; border-radius: 8px; overflow: hidden; cursor: pointer;">
                        <div style="background: linear-gradient(360deg, rgba(0, 0, 0, 0.1) 100%, rgba(0, 0, 0, 0.759325) 0.44%, rgba(0, 0, 0, 0.016376) 100.6%, rgba(0, 0, 0, 0) 100%); border-radius: 8px; height: 100%; display: flex; flex-direction: column; justify-content: end; position: relative;">
                            <div class="img_container">
                                <img class="main_image_img" width="100%" height="100%" src="${image_url}" loading="lazy">
                                <img class="bleed_blur_img" width="100%" height="100%" src="${image_url}" loading="lazy">
                            </div>   
                            <div class="row ${explore_all_product_case ? 'd-none':''}">
                                <div class="col-12 card_content">
                                    <div style="position: absolute; top: 10px; left: 10px; z-index: 999; padding: 2px 8px; background: #DDDDDD; border: 1px solid #a3aaaf; border-radius: 4px; max-width: 90%;">
                                        <div style="color: #787878; font-size: 14px; font-family: 'Poppins'; font-weight: 700;">${video_course_data.l2_name}</div>
                                    </div>
                                    <div class="start_button_parent_style" style="display: flex; justify-content: center; align-items: center; z-index: 999; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; height: 66px; padding: 0px 10px; color: white; font-size: 18px; font-family: 'Poppins'; font-weight: 600; background: #000000; opacity: 0.8; word-wrap: break-word">
                                        ${EG_GR_HELPER.vernacularTextContent['product_text'][8]} &nbsp; <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${video_course_data.course_name}">${video_course_data.course_name}</span><img style="margin-inline-start: 12px;" src="/static/eg_dynamics_page/images/vector_arrow.png" alt="arrow" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-xs-12 col-sm-12 col-md-12 col-lg-5 align-self-center ${explore_all_product_case ? 'w-100':'mb-2'}">
                <div style="width: 100%; ${is_mobile ? 'text-align: center' : ''}">
                        <div style="font-family: 'Poppins'; font-style: normal; font-weight: 600; ${is_mobile ? 'font-size: 16px' : 'font-size: 24px'}; margin: 5px 0px; " title="${video_course_data.course_name}">${video_course_data.course_name}</div>
                        <div class="d-flex">
                            <div style="background: #FFC224; border-radius: 3.20px; ${is_mobile ? 'margin: auto' : '' }; padding: 2px 8px; display:flex; align-items: center; border: 1px #FFC224 solid; color: #282828; ${is_mobile ? ('font-size: 13px') : 'font-size: 16px'}; font-family: Poppins; font-weight: 500;">
                            <img src="/static/eg_dynamics_page/images/total_vdo_icon.png" width="19" height="18" alt="icon"/>
                                <span style="margin:0 3px; font-weight: 600;">${video_course_data.video_count }</span>${video_course_data.video_count  > 1 ? EG_GR_HELPER.vernacularTextContent['product_text'][3] : EG_GR_HELPER.vernacularTextContent['product_text'][2]}
                                <div style="height: 15px; border: 1px solid #282828; margin:0 5px;"></div>
                                <img src="/static/eg_dynamics_page/images/duration.png" width="15" height="15" alt="icon"/>
                                <span style="margin:0 3px; font-weight: 600;">${EG_GR_HELPER.formatDuration(video_course_data.duration)}</span>
                            </div>
                        </div>
                        <div class="d-flex" style="margin-top: 5px; ${is_mobile ? 'justify-content: center' : ''}">
                            ${explore_all_product_case ? `<div style="color: #787878; font-size: 14px; font-family: 'Poppins'; font-weight: 700;">${video_course_data.l2_name}</div>` : ''}
                        </div>
                    </div>
                    ${pricing_html}
                </div>
            </div>
            <script>
                EG_GR_HELPER.restructureProductTabs(1, "${video_course_data.l2_name}");
            </script>`;
        return video_course_html;
    },
    getELibraryCourseHtml : function(e_library_course_data, is_mobile, explore_all_product_case=false) {
        let image_url = '';
        let original_price = e_library_course_data.original_price;
        let current_price = e_library_course_data.current_price;
        if(e_library_course_data.course_logo_desktop === null && e_library_course_data.course_logo_mobile) {
            image_url = e_library_course_data.course_logo_mobile;
        } else if (e_library_course_data.course_logo_mobile === null && e_library_course_data.course_logo_desktop) {
            image_url = e_library_course_data.course_logo_desktop;
        } else {
            image_url = is_mobile ? e_library_course_data.course_logo_mobile : e_library_course_data.course_logo_desktop;
        }
        let conditional_height_css = '';
        let conditional_ellipsis_css = '';
        if (explore_all_product_case) {
            conditional_height_css = window.innerWidth > 992 ? 'margin-bottom: 10px;' : 'margin-bottom: 10px; margin-top: 15px;'; 
            conditional_ellipsis_css = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
        }


        let pricing_html = '';
        const currency_symbol = EG_GR_HELPER.getCurrencySymbol();
        EG_GR_HELPER.getClientFeatureDataForLocalStorage((api_response_data) => {
            if (!('ft_hide_packages' in api_response_data)) {
                pricing_html = `
                <div class="d-flex align-items-center  w-100 ${is_mobile ? 'justify-content-center' : ''}" style="margin-top: 5px;">
                    <div class="price d-flex align-items-center" style="margin: 0 4px;">
                        ${
                            e_library_course_data.e_book_course_free_status
                            ?  `<div style="font-weight: 700; font-size: 12px; color: #FFFFFF; background: #07C269; border-radius: 4.5px; text-align: center; padding: 2px 4px; font-family: 'Poppins';">${EG_GR_HELPER.vernacularTextContent['product_text'][10]}</div>`
                            :  `<div style="color: #3B4A54; font-size: 16px; font-weight: 700; font-family: 'Poppins'; margin-inline-end:5px;"><span style="font-family: 'Inter';">${currency_symbol}</span>${current_price.toLocaleString('en-IN')}</div>
                                ${
                                    e_library_course_data.original_price !== e_library_course_data.current_price
                                    ? `<s style="color: #3B4A54; ${is_mobile ? 'font-size: 12px' : 'font-size: 14px'}; font-family: 'Poppins'; font-weight: 500; text-decoration: line-through; word-wrap: break-word"><span style="font-family: 'Inter';">` + currency_symbol + `</span>` + original_price.toLocaleString('en-IN') +`</s>
                                        <div style="font-weight: 700; ${is_mobile ? 'font-size: 12px' : 'font-size: 14px'}; color: #FFFFFF; background: #07C269; border-radius: 4.5px; text-align: center; padding: 2px 4px; margin-inline-start: 20px; font-family: 'Poppins'; "> ${EG_GR_HELPER.calcPercentage(e_library_course_data.original_price, e_library_course_data.current_price)}<span>% ${EG_GR_HELPER.vernacularTextContent['product_text'][7]}</span></div>`
                                    : ''
                                }`
                        }
                    </div>
                </div>`;
            }
        });

        let e_library_course_html = `
            <div class="row" style="${is_mobile ? 'flex-flow: column-reverse' : '' }">
                <div class="col-xs-12 col-sm-12 col-md-12 col-lg-5 align-self-center ${is_mobile ? 'text-center' : ''} ${explore_all_product_case ? 'w-100':''}">
                    <div style="width: 100%; ${is_mobile ? 'text-align: center' : ''}">
                        <div style="font-family: 'Poppins'; font-style: normal; font-weight: 600; word-wrap: break-word; ${is_mobile ? 'font-size: 16px' : 'font-size: 24px'}; margin: 5px 0px; ${conditional_ellipsis_css}" title="${is_mobile ? e_library_course_data.course_name : ''}">${e_library_course_data.course_name}</div>
                        <div class="d-flex ${is_mobile ? 'justify-content-center' : ''}">
                            <div style="background: #FFC224; border-radius: 3.20px; display: flex; align-items: center; padding:2px 8px; border: 1px #FFC224 solid; color: #282828; ${is_mobile ? 'font-size: 13px' : 'font-size: 16px'}; font-family: 'Poppins'; font-weight: 500;">
                                <img src="/static/eg_dynamics_page/images/pdf_icon.png" width="12" height="14" alt="icon"/>
                                <div style="margin-top: 1.5px;"><span style="margin:0 3px; font-weight: 600;">${e_library_course_data.ebook_count}</span>${e_library_course_data.ebook_count > 1 ? EG_GR_HELPER.vernacularTextContent['product_text'][5] : EG_GR_HELPER.vernacularTextContent['product_text'][4]}</div>
                            </div>
                        </div>
                        ${pricing_html}
                    </div>
                </div>
                <div class="col-xs-12 col-sm-12 col-md-12 col-lg-7 align-self-center mb-2 img_background_loader ${explore_all_product_case ? 'w-100':''}">
                    <div onclick="EG_GR_HELPER.redirectToL2Url('${e_library_course_data.l2_url}')" style="${conditional_height_css} max-width: 629px; width: 100%; display: block; margin: auto; border-radius: 8px; overflow: hidden; cursor: pointer;">
                        <div style="background: linear-gradient(360deg, rgba(0, 0, 0, 0.1) 100%, rgba(0, 0, 0, 0.759325) 0.44%, rgba(0, 0, 0, 0.016376) 100.6%, rgba(0, 0, 0, 0) 100%); border-radius: 8px; height: 100%; display: flex; flex-direction: column; justify-content: end; position: relative;">
                        <div class="img_container">
                            <img class="main_image_img" width="100%" height="100%" src="${image_url}" loading="lazy">
                            <img class="bleed_blur_img" width="100%" height="100%" src="${image_url}" loading="lazy">
                        </div>
                        <div class="row ${explore_all_product_case ? 'd-none':''}">
                                <div class="col-12 card_content">
                                    <div style="position: absolute; z-index: 999; top: 10px; left: 10px; ${is_mobile ? 'max-width: 92%' : 'max-width: 96%'}; padding: 2px 8px; background: #DDDDDD;  border: 1px solid #a3aaaf; border-radius: 4px;">
                                        <div style="color: #787878; font-size: 14px; font-family: 'Poppins'; font-weight: 700;">${e_library_course_data.l2_name}</div>
                                    </div>
                                    <div class="start_button_parent_style" style="display: flex; justify-content: center; align-items: center; z-index:999; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; height: 66px; padding: 0px 10px; color: white; font-size: 18px; font-family: 'Poppins'; font-weight: 600; background: #000000; opacity: 0.8; word-wrap: break-word">
                                        ${EG_GR_HELPER.vernacularTextContent['product_text'][11]} &nbsp; <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${e_library_course_data.course_name}">${e_library_course_data.course_name}</span><img style="margin-inline-start: 12px;" src="/static/eg_dynamics_page/images/vector_arrow.png" alt="arrow" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <script>
                EG_GR_HELPER.restructureProductTabs(0, "${e_library_course_data.l2_name}");
            </script>`;
        return e_library_course_html;
    },
    getTestseriesCourseHtml : function(testseries_course_data, is_mobile) {
        let testseries_course_html = `
            <div class="eg_gjs_card_hover_effect" style="height: 100%; margin-top: 4px; margin-bottom: 4px; border: 1px solid #f4433617; background: linear-gradient(180deg, #FEEBE7 0%, #FFF 100%); box-shadow: 0px 0px 15px 0px rgba(0, 0, 0, 0.15); border-radius: 8px; padding-top: 16px; padding-bottom: 8px">
                <div>
                    <div style="width: 56px; height: 56px; margin: auto; border: 1px solid #E3E3E3; background: #fff; border-radius: 4px; display: flex; justify-content: center; align-items: center;">
                        <img class="m-auto" width="43.5" height="43.5" src="`+ testseries_course_data.image_url +`" alt="l2_logo"/>
                    </div>
                </div>
                <div style="margin-top: 12px; padding: 0 15px;">
                    <div class="text-center" style="padding: 0 10px; margin-bottom: 2px; font-family: 'Poppins'; font-style: normal; font-weight: 600; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${testseries_course_data.exam_name}">${testseries_course_data.exam_name}</div>
                </div>
                <div class="row" style="border-radius: 4px;">
                    <div class="col-12 w-auto m-auto">
                        <div class="d-flex" style="margin-bottom: 16px; margin-top: 12px;">
                            <div style="background: #FFC224; border-radius: 3.20px; margin: auto; padding: 2px 8px; display:flex; align-items: center; border: 1px #FFC224 solid; color: #282828; font-size: 13px; font-family: Poppins; font-weight: 500;">
                                <img src="/static/eg_dynamics_page/images/total_test_count.png" width="12" height="14" alt="icon">
                                <span style="margin:0 3px; font-weight: 600;">${testseries_course_data.total_tests_count}</span>${testseries_course_data.total_tests_count > 1 ? EG_GR_HELPER.vernacularTextContent['test_text'][1] : EG_GR_HELPER.vernacularTextContent['test_text'][0]}
                            </div>
                        </div>
                        <!-- To open the test screen of iOS mWeb, 'test_id' query parameter is passed in the URL which differentiates it from the trending exams URL as both are of same nature -->
                        <div style="padding: 4px; background: #F53838; border-radius: 4.80px; border: 1px #F53838 solid; cursor: pointer;" onclick="EG_GR_HELPER.redirectToL2Url('${testseries_course_data.l2_url}?test_id=1')" >
                            <div style="background: rgba(255, 255, 255, 0); text-align: center;">
                                <div style="color: white; ${is_mobile ? 'font-size: 14px' : 'font-size: 16px'}; font-family: 'Poppins'; font-weight: 400; word-wrap: break-word">${EG_GR_HELPER.vernacularTextContent['test_text'][2]}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <script>
                EG_GR_HELPER.restructureProductTabs();
            </script>`;
        return testseries_course_html;
    },
    getL0L1DSForExploreAllProduct: (sub_action, callback) => {
        // On product tab click, first L0 and L1 item is clicked by default
        const xhr = new XMLHttpRequest();
        xhr.open('GET', '/api/v1/generic_handler?action=get_product_data_on_homepage&sub_action=' + sub_action);
        xhr.onload = function () {
            if (xhr.status === 200) {
                const resp = JSON.parse(xhr.responseText);
                if (resp.status) {
                    callback(resp.result.data);
                } else {
                    console.error('something went wrong');
                }
            } else {
                console.error('something went wrong');
            }
        }
        xhr.onerror = function () {
            console.error('Request error');
        };
        xhr.send();
    },
    checkDataIsLoaded: () => {
        const checkContentInterval = setInterval(() => {
            const loader_id = EG_GR_HELPER.isMobile() ? 'ajax_loading_base_mobile' : 'ajax_loading_base';
            let loader = window.parent.document.getElementById(loader_id);
            if(loader) {
                let loader_style = window.getComputedStyle(loader);
                let display_value = loader_style.getPropertyValue("display");
                if (display_value === 'none') {
                    let msg_parent = {
                        'if_action': 'set_iframe_height'
                    };
                    parent.postMessage(msg_parent, '*');
                    clearInterval(checkContentInterval);
                }
            }
        }, 100);
    },
    exploreAllProductL0ClickHandler: (idx_tab, l0_node_clicked, b64_encoded_l1_ds) => {
        document.querySelector('.explore_all_product_tab_body').children[3].style.display = "flex";
        // Disable the node so that repeated clicks will not do API call. Disable will be removed only after success of the last step of a multi-step process.
        // The last step of the multi-step process is product data associated with the L1 getting populated.
        l0_node_clicked.parentElement.classList.add("eg_disabled");
        const is_mobile = EG_GR_HELPER.isMobile();
        // Make all children in-acive by-default
        for (let l0_node of l0_node_clicked.parentElement.children) {
            $(l0_node).find('a')[0].style.border = '1px solid white';
            $(l0_node).find('a')[0].style.cursor = 'pointer';
        }
        // Make clicked child active
        $(l0_node_clicked).find('a')[0].style.border = '1px solid #FF9797';
        $(l0_node_clicked).find('a')[0].style.cursor = '';
        let html_l1_side_bar_string = "";
        // For fixing console error issue "Failed to execute 'btoa' on 'Window': The string to be encoded contains characters outside of the Latin1 range."
        // We use JSON.parse(decodeURIComponent(escape(atob(b64_encoded_l1_ds))))
        // Ref:- https://stackoverflow.com/questions/23223718/failed-to-execute-btoa-on-window-the-string-to-be-encoded-contains-characte
        for (const l1_ds of JSON.parse(decodeURIComponent(escape(atob(b64_encoded_l1_ds))))) {
            html_l1_side_bar_string += `
                <li style="margin: 1px 0; border-radius: 4px;" onclick="EG_GR_HELPER.getProductDataFromL1Id(${idx_tab}, this, ${l1_ds[0]})">
                    <div style="${is_mobile ? 'font-size: 12px;  padding: 4px;' : 'font-size: 14px; padding: 4px 6px;'}; font-family: 'Poppins'; font-weight: 400; cursor: pointer; line-height: 17.26px; word-wrap: break-word">${l1_ds[1]}</div>
                </li>`;
        }
        // Update L1s
        $(l0_node_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(1) ul")[0].innerHTML = html_l1_side_bar_string;
        // Click on 1st L1
        $(l0_node_clicked).parents(".explore_all_product_tab_body").find("div.row:nth-child(3) div:nth-child(1) ul li")[0].click();
        if (!window.location.href.includes('/wl_admin/')) {
            EG_GR_HELPER.checkDataIsLoaded();
        }
    },
    getProductDataFromL1Id: (idx_tab, clicked_l1_node, l1_id) => {
        document.querySelector('.explore_all_product_tab_body').children[3].style.display = "flex";
        // Disable the node so that repeated clicks will not do API call. Disable will be removed only after success of the last step of a multi-step process.
        // The last step of the multi-step process is product data associated with the L1 getting populated.
        clicked_l1_node.parentElement.classList.add("eg_disabled");
        // Make all children in-acive by-default
        for (let l1_node of clicked_l1_node.parentElement.children) {
            l1_node.style.background = '';
            l1_node.style.color = '#282828';
            l1_node.classList.add("eg_gjs_l1_sidebar_hover_style");
        }
        // Make clicked child active
        clicked_l1_node.style.background = '#E55757';
        clicked_l1_node.style.color = '#FFFFFF';
        clicked_l1_node.classList.remove("eg_gjs_l1_sidebar_hover_style");
        // Trigger the handler associated with the child
        const tab_handler = {
            0: EG_GR_HELPER.getLiveCoursesTabHtml,
            1: EG_GR_HELPER.getVideoCoursesTabHtml,
            2: EG_GR_HELPER.getELibraryTabHtml,
            3: EG_GR_HELPER.getTestSeriesTabHtml
        }
        tab_handler[idx_tab](clicked_l1_node, l1_id, () => {
            // Remove disabled from product's tab container
            $(clicked_l1_node).parents('.explore_all_product_tab_body').find('.row:nth-child(1) div ul')[0].classList.remove("eg_disabled");
            // Remove disabled from L0 container
            $(clicked_l1_node).parents('.explore_all_product_tab_body').find('.row:nth-child(2) div ul')[0].classList.remove("eg_disabled");
            // Remove disabled from L1 container
            clicked_l1_node.parentElement.classList.remove("eg_disabled");
        });
        if (!window.location.href.includes('/wl_admin/')) {
            EG_GR_HELPER.checkDataIsLoaded();
        }
    },
    exploreAllProductsTabClickHandler: (idx_tab, node_tab_clicked) => {
        document.querySelector('.explore_all_product_tab_body').children[3].style.display = "flex";
        const loader_id = EG_GR_HELPER.isMobile() ? 'ajax_loading_base_mobile' : 'ajax_loading_base';
        const ajax_base_loading_element = window.parent.document.getElementById(loader_id);
        if (ajax_base_loading_element) {
            ajax_base_loading_element.style.width = "0%";
            ajax_base_loading_element.style.height = "0%";
        }
        // L0 scroller set to left when go on next tab
        const lo_scrollbar_style = document.querySelector(".lo_scrollbar_style");
        lo_scrollbar_style.scrollTo({
            left: 0,
            behavior: "instant"
        });
        // Disable the node so that repeated clicks will not do API call. Disable will be removed only after success of the last step of a multi-step process.
        // The last step of the multi-step process is product data associated with the L1 getting populated.
        node_tab_clicked.parentElement.classList.add("eg_disabled");
        // Make all children in-acive by-default
        for (let product_tab of node_tab_clicked.parentElement.children) {
            product_tab.style.background = '#FFF';
            product_tab.style.boxShadow = 'rgba(0, 0, 0, 0.15) 0px 0px 12.6941px';
            product_tab.style.border = '0.85px solid rgb(242, 242, 242)';
            product_tab.style.cursor = 'pointer';
            product_tab.classList.add("eg_gjs_product_tab_hover_style");
        }
        // Make clicked child active
        node_tab_clicked.style.background = '';
        node_tab_clicked.style.boxShadow = '';
        node_tab_clicked.style.border = '';
        node_tab_clicked.style.cursor = '';
        node_tab_clicked.classList.remove("eg_gjs_product_tab_hover_style");
        const tab_sub_action_mapping = {
            0: 'get_live_class_data',
            1: 'get_video_course_data',
            2: 'get_ebook_data',
            3: 'get_test_series_data'
        }
        // Get all L0 and L1 ds
        EG_GR_HELPER.getL0L1DSForExploreAllProduct(tab_sub_action_mapping[idx_tab], (l0_l1_ds) => {
            if (l0_l1_ds.length === 0) {
                EG_GR_HELPER.exploreAllProductsTabClickHandler(idx_tab + 1, node_tab_clicked.nextElementSibling);
                node_tab_clicked.remove();
            }
            let html_l0_tab_string = "";
            const is_mobile = EG_GR_HELPER.isMobile();
            for (const l0_ds of l0_l1_ds) {
                // For fixing console error issue "Failed to execute 'btoa' on 'Window': The string to be encoded contains characters outside of the Latin1 range."
                // We use ${btoa(unescape(encodeURIComponent(JSON.stringify(l0_ds[3]))))} in place of ${btoa(JSON.stringify(l0_ds[3]))}
                // Ref:- https://stackoverflow.com/questions/23223718/failed-to-execute-btoa-on-window-the-string-to-be-encoded-contains-characte
                html_l0_tab_string += `
                    <li class="nav-item col-4 col-lg-3 col-xl-2 ${is_mobile ? 'mx-1' : 'mx-2'} p-0" onclick="EG_GR_HELPER.exploreAllProductL0ClickHandler(${idx_tab}, this, '${btoa(unescape(encodeURIComponent(JSON.stringify(l0_ds[3]))))}')">
                        <a class="nav-link eg_gjs_lo_tab_hover_style" style="${is_mobile ? 'min-width: 115px; height: 120px;' : 'width: 100%; height: 152px; box-shadow: 0px 0px 12.694111824035645px rgba(0, 0, 0, 0.15);'}; background: white; border-radius: 8px;">
                            <div style="width: 100%; height:100%; flex-direction: column; justify-content: center; align-items: center; display: inline-flex">
                                <img width="${is_mobile ? 20 : 49}" height="${is_mobile ? 20 : 49}" src="${l0_ds[2]}" laoding="lazy">
                                <div style="text-align: center; color: #262626; ${is_mobile ? 'font-size: 12px' :'font-size: 14px'}; font-family: 'Poppins'; font-weight: 600; word-wrap: break-word; margin: 4px; overflow: hidden; text-overflow: ellipsis; max-width: 14em;">${l0_ds[1]}</div>
                            </div>
                        </a>
                    </li>`;
            };
            // Update L0 card
            $(node_tab_clicked).parents(".explore_all_product_tab_body").find(".row:nth-child(2) ul")[0].innerHTML = html_l0_tab_string;
            // Click on 1st L0 card
            $(node_tab_clicked).parents(".explore_all_product_tab_body").find(".row:nth-child(2) ul li")[0].click();
        });
        if (!window.location.href.includes('/wl_admin/')) {
            EG_GR_HELPER.checkDataIsLoaded();
        }
    },
    commonScriptExecutionFunction: (card_parent_node) => {
        Array.from(card_parent_node.querySelectorAll("script")).forEach( script_tag_old => {
            const script_tag_new = document.createElement("script");
            Array.from(script_tag_old.attributes).forEach( attr => {
                script_tag_new.setAttribute(attr.name, attr.value) 
            });
            const script_text = document.createTextNode(script_tag_old.innerHTML);
            script_tag_new.appendChild(script_text);
            script_tag_old.parentNode.replaceChild(script_tag_new, script_tag_old);
        });
    },
    restructureProductTabs: (order=null, l2_name=null) => {
        /*
        Order: On the basis of order we are appending or prepending the tags HTML
        If order value will be 1 then do append
        If order value will be 0 then do prepend.
        */
       function tagHTML(level_name) {
            return `
                <div class="mx-1 mt-1 w-auto" style="padding: 5px 12px; background: #e2e2e2; border-radius: 50px;">
                    <div style="color: #4c4646; font-size: 9px; font-family: 'Poppins';">${level_name}</div>
                </div>
            `;
       }
        let l1_node = $(document.currentScript).parents(".row")[1].querySelector(".col-4");
        let l0_node = $(document.currentScript).parents(".explore_all_product_tab_body").find(".row:nth-child(2)")[0];
        let product_count = $(document.currentScript).parents(".explore_all_product_tab_body").find(".row:nth-child(1) ul li").length;
        let courses_count = $(document.currentScript).parents(".row")[0].querySelectorAll(".eg_gjs_card_hover_effect").length;
        let l0_name = '', l1_name = '', temp_html = '';
        // Here putting condition on L2 name because in case of testseries we are not sending and showing L2 name.
        let level_names = [];
        if (l2_name !== null) {
            level_names.push(l2_name);
        }
        if (l1_node.querySelectorAll("ul li").length <= 1) {
            l1_name = l1_node.querySelectorAll("ul li div")[0].innerHTML;
            $(l1_node).hide();
            $('.scrollbar_style').addClass('justify-content-center');
            $('.scrollbar_style .eg_gjs_card_hover_effect').parent().addClass('col-md-4 col-lg-4').removeClass('col-md-6 col-lg-6');
            $(l1_node).next().addClass('mx-auto col-12').removeClass('col-8 col-lg-9');
            level_names.push(l1_name);
        } else {
            $(l1_node).show();
            $('.scrollbar_style').removeClass('justify-content-center');
            $('.scrollbar_style .eg_gjs_card_hover_effect').parent().addClass('col-md-6 col-lg-6').removeClass('col-md-4 col-lg-4');
            $(l1_node).next().removeClass('mx-auto col-12').addClass('col-8 col-lg-9');
        }
        if (l0_node.querySelectorAll("ul li").length <= 1) {
            l0_name = l0_node.querySelectorAll("ul li a div div")[0].innerHTML;
            $(l0_node).hide();
            level_names.push(l0_name);
        } else {
            $(l0_node).show();
        }
        let unique_level_names = new Set(level_names.reverse());
        for(let level of unique_level_names) {
            temp_html += tagHTML(level);
        }
        temp_html = `<div style="position: relative;" class="card_tag_element justify-content-center row col-12 align-self-center w-100 mx-auto">${temp_html}</div>`;
        if (order === 0) {
            $(document.currentScript).prev().prepend(temp_html);
        } else {
            $(document.currentScript).prev().append(temp_html);
        }
        if (courses_count <= 1 && product_count <= 1 && l0_node.querySelectorAll("ul li").length <= 1 && l1_node.querySelectorAll("ul li").length <= 1 && $(".explore_all_product_tab_body").find(".row:nth-child(1) ul li").text().trim() !== 'Test Series') {
            $(".explore_all_product_container").parent().parent().remove();
        }
    },
    sendLeadsData: () => {
        let form_node = $('#lead_form');
        let form_data_object = {};
        let inputs = $(form_node).find('input');
        let selects = $(form_node).find('select');
        let is_invalid = true;
        inputs.each(function () {
            let $this = $(this);
            let name = $this.attr('name');
            let value = $this.val().trim();
            let type = $this.attr('type');
            if ($this.attr('required') && value === '') {
                $(form_node)[0].reportValidity();
                alert("" + name + " is required.");
                is_invalid = false;
                return false;
            }
            if (type === "email") {
                let email_regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!email_regex.test(value)) {
                    $(form_node)[0].reportValidity();
                    alert("Invalid email format.");
                    is_invalid = false;
                    return false;
                }
            }
            if (type === "tel") {
                const input = form_node[0].querySelector("input[type='tel']");
                if (input) {
                    // get existing instance
                    const iti = window.intlTelInputGlobals.getInstance(input);
                    const phone_val = input.value.trim();
                    if (!phone_val || !iti.isValidNumber()) {
                        $(form_node)[0].reportValidity();
                        alert("Invalid phone number.");
                        is_invalid = false;
                        input.style.border = '1px solid red';
                        return false;
                    }
                }
            }
            if (name && name !== 'email_field' && name !== 'phone_field') {
                form_data_object[name] = value;
            }
        });
        if(selects){
            selects.each(function() {
                let $this = $(this);
                let name = $this.attr('name');
                let value = ($this.val() || "").trim();
                if ($this.attr('required') && value === '') {
                    alert("" + name + " is required.");
                    is_invalid = false;
                    return false;
                } else if (name) { 
                    form_data_object[name] = value;
                }
            });
        }
        if(!is_invalid) return;
        let form_data = new FormData();
        $('.submit_lead_form').prop('disabled', true);
        form_data.append('data', JSON.stringify(form_data_object));
        form_data.append('action', 'send_new_lead_mail_notification');
        let url = '/api/v1/generic_handler';
        fetch(url, {
            "method": 'PUT',
            "body": form_data
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(result => {
            // Lead form success modal
            let lead_form_success_modal = $(`
                <div class="modal fade" tabindex="-1">
                    <div class="modal-dialog eg_form_succes_modal_dialog" style="max-width: 700px">
                        <div class="modal-content">
                            <div class="modal-body text-center">
                                <div class="container">
                                    <!-- Animated Tickmark Icon (SVG) -->
                                    <svg class="tickmark-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="#009933" /><path d="M25 50 l20 20 l30 -30" stroke="#fff" stroke-width="5" /></svg>
                                    <h1>Success!</h1><br>
                                    <h3>Your request has been submitted successfully</h3><br>
                                    <h4>We will contact you shortly</h3>
                                    <p>Feel free to explore the portal</p>
                                    <button type="button" class="btn" data-bs-dismiss="modal"> <a href="/" class="success-button">OK</a></button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `);
            // Append to body
            $('body').append(lead_form_success_modal);
            // Get how much the parent window has been scrolled from the top
            let scrolled_from_top = window.parent.scrollY || window.parent.document.documentElement.scrollTop;
            // Add extra offset to vertically center the modal relative to the parent viewport
            // We do this because the iframe's scrollbar is hidden, and the modal needs to appear centered in the parent window
            let extra_margin_to_scroller = EG_GR_HELPER.isMobile() ? 100 : 200;
            document.querySelector('.eg_form_succes_modal_dialog').style.marginTop = scrolled_from_top + extra_margin_to_scroller + "px";
            // Hide the scroller when open the modal
            window.parent.document.body.style.overflow = "hidden";
            let modal = new bootstrap.Modal(lead_form_success_modal[0]);
            modal.show();
            // Remove modal from DOM after hiding
            lead_form_success_modal.on('hidden.bs.modal', function () {
                lead_form_success_modal.remove();
                // Show the scroller when open the modal
                window.parent.document.body.style.overflow = "auto";
            });
            inputs.each(function() {
                $(this).val('');
            })
            selects.each(function() {
                $(this).val('');
            })
        })
        .catch(error => {alert("Something went wrong."); console.error('Error:', error)})
        .finally(() => $('.submit_lead_form').prop('disabled', false))
    }
}