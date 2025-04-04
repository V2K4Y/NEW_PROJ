let languages_map = {};
let exam_menu_json_data = [];
const SCREEN_WIDTH = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);

function getCookie(key) {
    var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
    return keyValue ? keyValue[2] : null;
}

function dateConversion(input_date_data) {
    // For conversion date into like June 9 2024
    const input_date = new Date(input_date_data).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    const date_parts = input_date.split(' ');
    const day = date_parts[1].slice(0, -1);
    const month = date_parts[0];
    const year = date_parts[2];

    const formatted_date = `${day} ${month} ${year}`;
    return formatted_date;
}

function timeConversionInMinsGivenInSeconds(given_time_in_seconds) {
    let given_time = '';
    if (given_time_in_seconds < 60) {
        given_time = (given_time_in_seconds === 1) ? '1 second' : Math.floor(given_time_in_seconds) + ' seconds';
    } else {
        let minutes = Math.floor(given_time_in_seconds / 60);
        given_time = (minutes === 1) ? '1 Min.' : minutes + ' Mins.';
    }
    return given_time;
}

function seoTransform(exam_name) {
    // To format the L2 name.
    // Keeping only alphabets, numbers and space
    let t1 = exam_name.replace(/[^a-zA-Z0-9 /]/g, '');
    // Remove consecutive space
    let t2 = t1.replace(/\s+/g, ' ').trim();
    // (Converting space and '/' to '-') and (Converting overall to lowercase)
    let t3 = t2.replace(/[ /]/g, '-').toLowerCase();
    return t3;
}

function getLanguageMap() {
    return $.get(`/static/json/languages_map.json`,
        function (resp) {
            languages_map = resp;
        },
        "json"
    );
}

function getPopularExams() {
    return $.get(`/api/v2/live_stats?p=homepage_popular_exams`,
        function (resp) {
            const trending_l2s = JSON.parse(resp.result.data.trending_l2s);
            let html2 = ``;
            $.each(trending_l2s, function (index, exam_details) {
                html2 += `
                    <div class="col-6 col-md-3 col-lg-3">
                        <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="text-center bg-white p-4 mb-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);" onclick="window.location.href='${exam_details.url}'">
                            <a href="${exam_details.url}">
                                <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${exam_details.image}" style="max-width: 60px; max-height: 60px">
                                <p class="mt-3 text-dark font-weight-bold">${exam_details.name}</p>
                            </a>
                        </div>
                    </div>
                `;
            });
            $(`#popular_exams_list2`).html(html2);
        },
        `json`
    );
}

function getUpcomingExams(target_month = null) {
    next_month = null;
    const current_date = new Date();

    if (target_month === null) {
        // Function to format current_date as 'Jul 2025'
        const formatDate = (d) => d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        // Get current month and next month
        target_month = formatDate(current_date);
        current_date.setMonth(current_date.getMonth() + 1);
        next_month = formatDate(current_date);
    }

    const data = {
        target_month: target_month
    };
    return $.get(`/exam_calendar?action=get_exam_calendar_data`, data,
        function (resp) {
            const month_cal = resp.result.data.month_cal;
            let html1 = ``;
            let html2 = ``;
            if (!month_cal.length) {
                if (next_month !== null) {
                    getUpcomingExams(next_month)
                }
            }
            $.each(month_cal, function (index, exam_details) {
                const exam_name = exam_details[1];
                const exam_url = `/tests/${exam_details[0]}/${exam_details[2]}`;
                const image_url = exam_details[3];
                let sub_title_html = `${localDatetimeString(exam_details[4])}`;
                if (exam_details[4] !== exam_details[5]) {
                    sub_title_html = `${localDatetimeString(exam_details[4])} <b class="text-dark">To</b> ${localDatetimeString(exam_details[5])}`;
                }
                if (index <= 10) {
                    html1 += `<li><a href="${exam_url}">${exam_name}</a></li>`;
                }
                html2 += `
                    <div class="col-6 col-md-3 col-lg-3">
                        <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="text-center bg-white p-4 mb-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);" onclick="window.location.href='${exam_url}'">
                            <a href="${exam_url}">
                                <img class="lazy_img_ks" style="max-width: 60px; max-height: 60px" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}">
                                <p class="mt-3 mb-1 text-dark font-weight-bold">${exam_name}</p>
                                <p class="mt-1">${sub_title_html}</p>
                            </a>
                        </div>
                    </div>
                `;
            });


            $(`#upcoming_exams_in_header`).html(html1);
            $(`#upcoming_exams_in_footer`).html(html1);
            $(`#upcoming_exams_list`).html(
                `<li><span>Upcoming Exams:</span></li>${html1}`
            );

            $(`#upcoming_exams_container`).html(html2);
            $(`#ks-upcoming_exams`).show();
        },
        `json`
    );
}

function getClientMetaAndFeatureForHomepage() {
    return $.get(`/api/v1/generic_handler?action=get_client_meta_and_feature_for_homepage`,
        function (resp) {
            const client_meta_and_feature_for_homepage = resp.result.data;
            const logo_header = client_meta_and_feature_for_homepage.logo_header;
            $(`.client_logo_img_tag`).attr('src', logo_header);
            $(`.client_logo_img_tag`).attr('data-src', logo_header);
        },
        "json"
    );
}

function getUserProfileData() {
    return $.get("/api/v2/mytests/profilecard");
}

$(document).ready(function () {
    getClientMetaAndFeatureForHomepage();
    if (getCookie('eg_user') !== null) {
        $(".ks-btn-for-logged-in-user").show();
        $(".ks-btn-for-logged-out-user").remove();
        getUserProfileData().done(function (response) {
            console.log(response.result.data);
            let current_user_name = response.result.data.name;
            let profile_img_url = response.result.data.profile_image;
            $('.profile_img_url').attr("src", profile_img_url);
            $('.ks-current_user_name').html(current_user_name);

            if (response.result.user.level !== 9) {
                $(`#wl_admin_nav_link`).removeClass(`d-none`);
            } else {
                $(`#wl_admin_nav_link`).remove();
            }
        });
    }
    else {
        $(".ks-btn-for-logged-out-user").show();
        $(".ks-btn-for-logged-in-user").remove();
    }
    $(window).scroll(function () {
        $.each($('img.lazy_img_ks'), function () {
            if ($(this).attr('data-src')) {
                let source = $(this).data('src');
                $(this).attr('src', source);
                $(this).removeAttr('data-src');
            }
        })
    });

    showFloatingCartButton();
});

function showHideLoader(show_loader) {
    $(`#preloader`).hide();
    if (show_loader) {
        $(`#preloader`).show();
    }
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    let options = { month: 'short', day: 'numeric', year: 'numeric' };
    // Changing Date object into ISO string first so that it support iOS also alog with web.
    return new Date(new Date(date).toISOString()).toLocaleDateString("en-US", options);
}

function showSearchBar() {
    $('#search').addClass('open');
};

$('#search, #search .close').on('click', function (event) {
    console.log(event.target.className);
    if (event.target == this || (event.target.className.split(' ')).includes('close')) {
        $(this).removeClass('open');
    }
});

function searchExam(keyword) {
    const search_results_elem = $(`#searchResults`);
    if (keyword.length < 3) {
        search_results_elem.addClass("d-none");
        return;
    }
    const data = JSON.stringify({ 'keyword': keyword })
    $.post(`/api/v1/ecatalog/examajaxsearch`, data,
        function (resp) {
            const resp_data = resp.result.data;
            search_results_elem.html(``);
            search_results_elem.data('selected_index', -1)

            let html = ``;
            if (resp_data.length > 0) {
                search_results_elem.removeClass("d-none");
                resp_data.forEach((option, index) => {
                    html += `
                    <li class="list-group-item list-group-item-action p-1" data-index="${index}" data-url="${option.url}" onclick="window.open('${option.url}')">
                        <img src="${option.image_url}" style="height:32px;">
                        ${option.name}
                    </li>
                `;
                });
            } else {
                html += `
                <li class="list-group-item list-group-item-action p-1">
                    No Result Found
                </li>
            `;
            }
            search_results_elem.html(html);
        },
        `json`
    );
}

// Handle keyboard navigation
function chooseSearchBarResultItem(e) {
    const items = searchResults.querySelectorAll("li");
    const search_results_elem = $(`#searchResults`);
    const selected_index = search_results_elem.data('selected_index');

    if (e.key === "ArrowDown" && items.length > 0) {
        search_results_elem.data('selected_index', (selected_index + 1) % items.length)
        highlightSelection(items);
        e.preventDefault();
    } else if (e.key === "ArrowUp" && items.length > 0) {
        search_results_elem.data('selected_index', (selected_index - 1 + items.length) % items.length)
        highlightSelection(items);
        e.preventDefault();
    } else if (e.key === "Enter" && selected_index >= 0) {
        window.open($(items[selected_index]).data('url'));
        e.preventDefault();
    }
}

// Highlight selected item
function highlightSelection(items) {
    const selected_index = $(`#searchResults`).data('selected_index');
    items.forEach(item => item.classList.remove("active"));
    items[selected_index].classList.add("active");
    // Scroll to keep selected item in view
    items[selected_index].scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function getExamMenu() {
    function generateL0ExamMenuForMobile() {
        let html = ``;
        $.each(exam_menu_json_data, function (l0_index, l0_data) {
            html += `
            <li class="p-1 border-bottom" onclick="generateL1ExamMenu(true, ${l0_index})">
                <div class="row">
                    <div class="col-2">
                        <img src="${l0_data[1][1]}" />
                    </div>
                    <div class="col-10">
                        ${l0_data[1][0]}
                    </div>
                </div>
            </li>`;
        });
        $("#exam_menu_mobile_sidebar_container").show();
        $(`#exam_menu_mobile_sidebar_container #menu-l0 ul`).html(html);
        $("#exam_menu_mobile_sidebar_container .exam_menu_sidebar").addClass("active");
        $("#exam_menu_mobile_sidebar_container #menu-l0").addClass("active");
    }
    function generateL0ExamMenuForDesktop() {
        let html = ``;
        $.each(exam_menu_json_data, function (l0_index, l0_data) {
            html += `
            <li class="p-1 border-bottom exam_menu_l0_li l0-${l0_index}" onmouseover="generateL1ExamMenu(false, ${l0_index})">
                <a href="/exams/${seoTransform(l0_data[1][0])}/${l0_data[0]}">
                    <div class="row">
                        <div class="col-2">
                            <img src="${l0_data[1][1]}" style="max-height: 30px;" />
                        </div>
                        <div class="col-9">
                            ${l0_data[1][0]}
                        </div>
                        <div class="col-1">
                            <i class="flaticon-right-chevron"></i>
                        </div>
                    </div>
                </a>
            </li>`;
        });
        $("#exam_menu_desktop_sidebar_container").show();
        $(`#exam_menu_desktop_sidebar_container ul`).html(html);
        generateL1ExamMenu(false, 0);
    }
    const is_small_device = window.innerWidth < 900;
    if (exam_menu_json_data.length) {
        if (is_small_device) {
            generateL0ExamMenuForMobile();
        } else {
            generateL0ExamMenuForDesktop();
        }
        return;
    }
    $.get(`/static/media/wl_client/256322/exam_menu/main_menu.json`,
        function (resp) {
            exam_menu_json_data = resp;
            if (is_small_device) {
                generateL0ExamMenuForMobile();
            } else {
                generateL0ExamMenuForDesktop();
            }
        },
        `json`
    );
}

function generateL1ExamMenu(is_mobile, l0_index) {
    $(`.exam_menu_l0_li`).removeClass('hovered');
    $(`.exam_menu_l0_li.l0-${l0_index}`).addClass('hovered');
    l0_data = exam_menu_json_data[l0_index][1]
    l1_data = l0_data[2]
    if (is_mobile) {
        let html = ``;
        $.each(l1_data, function (l1_id, l1_details) {
            html += `
            <li class="p-1 border-bottom" onclick="generateL2ExamMenu(${l0_index}, ${l1_id})">
                ${l1_details[0]}
            </li>`;
        });
        $(`#menu-l1 ul`).html(html);
        $(`#menu-l1 h4`).html(l0_data[0]);
        $("#exam_menu_mobile_sidebar_container .menu").removeClass("active");
        $("#menu-l1").addClass("active");
    } else {
        let html = ``;
        $.each(l1_data, function (l1_id, l1_details) {
            let l2_html = ``;
            $.each(l1_details[1], function (l2_index, l2_details) {
                l2_html += `
                <div class="col-4 mb-2">
                    <a href="/tests/${l2_details[0]}/${seoTransform(l2_details[1])}">${l2_details[1]}</a>
                </div>`;
            });
            html += `
            <div class="row ms-3 me-3 mt-2 pb-2 border-bottom">
                <div class="col-12 mb-2 font-weight-bold">
                    <a href="/ecatalog/${l1_id}/${seoTransform(l1_details[0])}">${l1_details[0]}<i class="flaticon-right-chevron"></i></a>
                </div>
                ${l2_html}
            </div>`;
        });
        $(`#menu-l1-l2`).html(html);
        $(`#menu-l1-l2`).addClass('active');
    }
}

function generateL2ExamMenu(l0_index, l1_id) {
    l1_data = exam_menu_json_data[l0_index][1][2][l1_id]
    l2_data = l1_data[1]
    let html = ``;
    $.each(l2_data, function (l2_index, l2_details) {
        html += `
        <li class="p-1 border-bottom" onclick="window.open('/tests/${l2_details[0]}/${seoTransform(l2_details[1])}')">
            ${l2_details[1]}
        </li>`;
    });
    $(`#menu-l2 ul`).html(html);
    $(`#menu-l2 h4`).html(l1_data[0]);
    $("#exam_menu_mobile_sidebar_container .menu").removeClass("active");
    $("#menu-l2").addClass("active");
}

function goBackInExamMenu(level) {
    if (level !== null) {
        $("#exam_menu_mobile_sidebar_container .menu").removeClass("active");
        $(`#exam_menu_mobile_sidebar #menu-l${level}`).addClass("active");
    } else {
        $("#exam_menu_mobile_sidebar_container .menu, .exam_menu_sidebar").removeClass("active");
        $("#exam_menu_mobile_sidebar_container, #exam_menu_desktop_sidebar_container").hide();
    }
}

// function to decode and get query argument in url based on key, if present
function getUrlArgument(arg) {
    let vars = {};
    let parts = window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function (m, key, value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}

function utf8ToBase64(str) {
    return btoa(unescape(encodeURIComponent(str)));
}

function base64ToUtf8(str) {
    return decodeURIComponent(escape(atob(str)));
}

function encodeDataToString(custom_object) {
    let json_str = JSON.stringify(custom_object);
    // We need to escape the UTF-8 sequences as "btoa" only deals with ASCII
    return btoa(unescape(encodeURIComponent(json_str)));
}

function decodeStringToObject(str) {
    let json_str = decodeURIComponent(escape(atob(str)));
    return JSON.parse(json_str);
}

function convertDays(numDays) {
    let years = Math.floor(numDays / 365);
    let remainingDays = numDays % 365;
    let months = Math.floor(remainingDays / 30);
    let days = remainingDays % 30;

    let result = [];
    if (years) result.push(`${years} Year(s)`);
    if (months) result.push(`${months} Month(s)`);
    if (days) result.push(`${days} Day(s)`);

    return result.join(', ') || "0 day(s)"; // If 0 days, show "0 day(s)"
}

// Function to add/update cart data in localStorage
function addToCart(button, category, productId) {
    // Retrieve existing cart data or initialize an empty object
    let cart = JSON.parse(localStorage.getItem("cart")) || {};

    // Update the category with the new product ID (replace old ID)
    cart[category] = productId;

    // Save updated cart data back to localStorage
    localStorage.setItem("cart", JSON.stringify(cart));

    showFloatingCartButton();
    $(button).html(`Added to Cart`);
}

function showFloatingCartButton() {
    $(`#floatingCartButtonWrap`).hide();
    const total_product = Object.keys(getCart()).length;
    if (total_product) {
        $(`#floatingCartButtonWrap #product_count`).html(total_product);
        $(`#floatingCartButtonWrap`).show();
    }
}

// Function to get cart data
function getCart() {
    return JSON.parse(localStorage.getItem("cart")) || {};
}

// Function to get cart data
function getCartDetails() {
    const cart = getCart();
    const total_product = Object.keys(cart).length;
    if (total_product === 0) {
        $(`#cart_details_modal`).modal('hide');
        return;
    };
    
    showHideLoader(true);
    $.get(`/api/v2/cart/exam_package/0`, getCart(),
        function (resp) {
            const data = resp.result.data;
            const package_ts = data.package_ts;
            const ebook_course_details = data.ebook_course_details;
            const video_course_details = data.video_course_details;
            const live_class_course_details = data.live_class_course_details;

            let html = ``;

            if (package_ts !== undefined) {
                let price_html = `
                    <span class="price">
                        ₹${package_ts[3]}
                    </span>`;
                if (package_ts[3] !== package_ts[2]) {
                    const offer_percentage = parseInt(100 - ((package_ts[2] * 100) / package_ts[3]));
                    price_html = `
                        <span class="price">
                            <span class="text-dark" style="text-decoration: line-through;">₹${package_ts[3]}</span>
                            <small> ₹${package_ts[2]}</small>
                            <span class="btn btn-success btn-sm" style="font-weight: 700; font-size: 14px;">
                                ${offer_percentage}% Off
                            </span>
                        </span>`;
                }
                html += `
                    <div class="single-courses-item">
                        <div class="row align-items-center">
                            <div class="col-12 col-md-4">
                                <div class="courses-image">
                                    <img class="lazy_img_ks" src="/static/images/L2BundlePackage/test_series_pack.png" alt="image">
                                </div>
                            </div>
                            <div class="col-12 col-md-8">
                                <div class="courses-content">
                                    <h3>
                                        Testseries: ${package_ts[0]}
                                    </h3>
                                    <p>
                                        <span class="fw-bolder">Validity: ${convertDays(package_ts[4])}</span>
                                    </p>
                                    ${price_html}
                                    <p>
                                        <button class="btn btn-sm btn-danger p-1" onclick="removeFromCart('ts_pack_id');">
                                            X Remove
                                        </button>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>`;
            }

            if (video_course_details !== undefined) {
                const image_url = window.innerWidth >= 600 ? video_course_details[2] ? video_course_details[2] : video_course_details[3] : video_course_details[3]
                let price_html = `
                    <span class="price">
                        ₹${video_course_details[4]}
                    </span>`;
                if (video_course_details[5] !== video_course_details[4]) {
                    const offer_percentage = parseInt(100 - ((video_course_details[4] * 100) / video_course_details[5]));
                    price_html = `
                        <span class="price">
                            <span class="text-dark" style="text-decoration: line-through;">₹${video_course_details[5]}</span>
                            <small> ₹${video_course_details[4]}</small>
                            <span class="btn btn-success btn-sm" style="font-weight: 700; font-size: 14px;">
                                ${offer_percentage}% Off
                            </span>
                        </span>`;
                }

                html += `
                    <div class="single-courses-item">
                        <div class="row align-items-center">
                            <div class="col-12 col-md-4">
                                <div class="courses-image">
                                    <img src="${image_url}" alt="image">
                                </div>
                            </div>
                            <div class="col-12 col-md-8">
                                <div class="courses-content">
                                    <h3>
                                        Video Course: ${video_course_details[1]}
                                    </h3>
                                    <ul class="courses-content-footer d-flex justify-content-between align-items-center text-dark">
                                        <li><i class='flaticon-agenda'></i> ${video_course_details[6].length} Videos</li>
                                    </ul>
                                    ${price_html}
                                    <p>
                                        <button class="btn btn-sm btn-danger p-1" onclick="removeFromCart('vdco_id');">
                                            X Remove
                                        </button>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>`;
            }

            if (ebook_course_details !== undefined) {
                const image_url = window.innerWidth >= 600 ? ebook_course_details[2] : ebook_course_details[3];
                let price_html = `
                    <span class="price">
                        ₹${ebook_course_details[4]}
                    </span>`;
                if (ebook_course_details[5] !== ebook_course_details[4]) {
                    const offer_percentage = parseInt(100 - ((ebook_course_details[4] * 100) / ebook_course_details[5]));
                    price_html = `
                        <span class="price">
                            <span class="text-dark" style="text-decoration: line-through;">₹${ebook_course_details[5]}</span>
                            <small> ₹${ebook_course_details[4]}</small>
                            <span class="btn btn-success btn-sm" style="font-weight: 700; font-size: 14px;">
                                ${offer_percentage}% Off
                            </span>
                        </span>`;
                }

                html += `
                    <div class="single-courses-item">
                        <div class="row align-items-center">
                            <div class="col-12 col-md-4">
                                <div class="courses-image">
                                    <img src="${image_url}" alt="image">
                                </div>
                            </div>
                            <div class="col-12 col-md-8">
                                <div class="courses-content">
                                    <h3>
                                        Ebook Course: ${ebook_course_details[1]}
                                    </h3>
                                    <ul class="courses-content-footer d-flex justify-content-between align-items-center text-dark">
                                        <li><i class='flaticon-agenda'></i> ${ebook_course_details[6].length} eBooks</li>
                                    </ul>
                                    ${price_html}
                                    <p>
                                        <button class="btn btn-sm btn-danger p-1" onclick="removeFromCart('ebco_id');">
                                            X Remove
                                        </button>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>`;
            }

            html = `
                <div class="row justify-content-center">
                    ${html}
                </div>`;

            $(`#cart_details_modal .modal-body`).html(html);
            $(`#cart_details_modal`).modal('show');

            showHideLoader(false);
        },
        "json"
    );
}

// Function to get cart data
function goToPaymentpage() {
    const cart = getCart();
    const total_product = Object.keys(cart).length;
    if (total_product === 0) return;

    let redirect_url = `/cart/exam_package/0?source=exam&id=0`
    $.each(cart, function (product, product_id) { 
        redirect_url += `&${product}=${product_id}`;
    });
    window.location.href = redirect_url;
}

// Function to remove a product category from the cart
function removeFromCart(category) {
    let cart = JSON.parse(localStorage.getItem("cart")) || {};
    if (cart[category]) {
        delete cart[category]; // Remove the category from cart
        localStorage.setItem("cart", JSON.stringify(cart));
    }
    showFloatingCartButton();
    getCartDetails();
}