const SPLITTED_PATHNAME = window.location.pathname.split('/');
const L2_ID = SPLITTED_PATHNAME[2];

$(document).ready(function () {
    let vdco_id = parseInt(getUrlArgument('vdco_id'));
    let ebco_id = parseInt(getUrlArgument('ebco_id'));
    if (!isNaN(vdco_id)) {
        showVideoCourseDetails(vdco_id);
    } else if (!isNaN(ebco_id)) {
        showEbookCourseDetails(ebco_id);
    }
    history.pushState({}, '', window.location.pathname);
});

function getPopularExams() {
    return $.get(`/api/v2/live_stats?p=homepage_popular_exams`,
        function (resp) {
            const trending_l2s = JSON.parse(resp.result.data.trending_l2s);
            let html2 = ``;
            $.each(trending_l2s, function (index, exam_details) {
                html2 += `
                    <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="col-md-3 col-lg-2 text-center bg-white p-4 m-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);">
                        <a href="${exam_details.url}">
                            <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${exam_details.image}" style="max-width: 60px; max-height: 60px">
                            <p class="mt-3 text-dark font-weight-bold">${exam_details.name}</p>
                        </a>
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
                    <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="col-md-3 col-lg-2 text-center bg-white p-4 m-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);">
                        <a href="${exam_url}">
                            <img class="lazy_img_ks" style="max-width: 60px; max-height: 60px" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}">
                            <p class="mt-3 mb-1 text-dark font-weight-bold">${exam_name}</p>
                            <p class="mt-1">${sub_title_html}</p>
                        </a>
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

function getL2ProductStats() {
    return $.get(`/api/v1/android/app_feature_status?l2_id=${L2_ID}&get_features_count=1`,
        function (resp) {
            const app_feature_status_data = resp.result.data;
            $.each([
                'ft_allow_live_classes1',  'ft_allow_video_course',  'ft_allow_e_library',  'ft_show_quizes',  'tests_available'
            ], function (_, key_name) {
                const total_count = app_feature_status_data[key_name];
                console.log(key_name, total_count)
                if (!total_count) {
                    $(`#${key_name}_stat`).remove();
                    return;
                }
                $(`#${key_name}_stat #total_count`).html(total_count);
                $(`#${key_name}_stat`).show();
            });
        },
        `json`
    );
}

function getPopularLiveClassData() {
    const data = {
        'action': 'get_live_class_courses_with_l2_id',
        'l2_id': L2_ID
    };
    return $.post(`/api/v3/android/generic_handler`, data,
        function (resp) {
            const data = resp.result.data;
            let html = ``;
            $.each(data, function (_, lcco_details) {
                const image_url = window.innerWidth >= 600 ? lcco_details[4] : lcco_details[5];
                const about_course = JSON.parse(lcco_details[3]).about;
                let price_html = `<span class="btn btn-success btn-sm mb-4" style="font-weight: 700; font-size: 14px;">Free</span>`;
                if (!lcco_details[12]) {
                    if (lcco_details[9] !== lcco_details[10]) {
                        price_html = `
                            <span class="price">
                                <span class="text-dark" style="text-decoration: line-through;">₹${lcco_details[9]}</span>
                                <small> ₹${lcco_details[10]}</small>
                                <span class="btn btn-success btn-sm mb-4" style="font-weight: 700; font-size: 14px;">${100 - ((lcco_details[10] * 100) / lcco_details[9])}</span>
                            </span>`;
                    } else {
                        price_html = `
                            <span class="price">
                                ₹${lcco_details[10]}
                            </span>`;
                    }
                }

                html += `
                    <div class="col-lg-4 col-md-6">
                        <div class="single-courses-item">
                            <div class="row align-items-center">
                                <div class="col-12">
                                    <div class="courses-image">
                                        <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}" alt="image">
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="courses-content">
                                        ${price_html}
                                        <h3>
                                            ${lcco_details[1]}
                                        </h3>
                                        <p>${about_course}</p>
                                        <ul class="courses-content-footer d-flex justify-content-between align-items-center text-dark">
                                            <li><i class='flaticon-agenda'></i> ${lcco_details[8]} Classes</li>
                                            <li><i class='flaticon-translation'></i> ${languages_map[lcco_details[2]].fullname}</li>
                                        </ul>
                                        <ul class="courses-content-footer d-flex justify-content-between align-items-center text-dark">
                                            <li><i class="flaticon-calendar"></i> ${dateConversion(lcco_details[6])} To ${dateConversion(lcco_details[7])}</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>`;
            });
            if (html) {
                $(`#live_class_section #live_class_list`).html(html);
                $(`#live_class_section`).show();
            }
        },
        `json`
    );
}

function getPopularVideoCourseData() {
    const data = {
        'action': 'get_video_courses_with_l2_id',
        'l2_id': L2_ID
    };
    return $.post(`/api/v2/android/generic_handler`, data,
        function (resp) {
            const data = resp.result.data;
            let html = ``;
            $.each(data, function (_, vdco_details) {
                const image_url = window.innerWidth >= 600 ? vdco_details[2] : vdco_details[3];
                let price_html = `<span class="btn btn-success btn-sm mb-4" style="font-weight: 700; font-size: 14px;">Free</span>`;
                if (!vdco_details[10]) {
                    if (vdco_details[5] !== vdco_details[6]) {
                        const offer_percentage = parseInt(100 - ((vdco_details[6] * 100) / vdco_details[5]));
                        price_html = `
                            <span class="price">
                                <span class="text-dark" style="text-decoration: line-through;">₹${vdco_details[5]}</span>
                                <small> ₹${vdco_details[6]}</small>
                            </span>
                            <span class="btn btn-success btn-sm mb-4" style="font-weight: 700; font-size: 14px;">
                                ${offer_percentage}% Off
                            </span>`;
                    } else {
                        price_html = `
                            <span class="price">
                                ₹${vdco_details[6]}
                            </span>`;
                    }
                }

                html += `
                    <div class="col-lg-4 col-md-6">
                        <div class="single-courses-item" onclick="showVideoCourseDetails(${vdco_details[0]})">
                            <div class="row align-items-center">
                                <div class="col-12">
                                    <div class="courses-image">
                                        <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}" alt="image">
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="courses-content">
                                        ${price_html}
                                        <h3>
                                            ${vdco_details[1]}
                                        </h3>
                                        <ul class="courses-content-footer d-flex justify-content-between align-items-center text-dark">
                                            <li><i class='flaticon-agenda'></i> ${vdco_details[4]} Videos</li>
                                            <li><i class='flaticon-time'></i> ${timeConversionInMinsGivenInSeconds(vdco_details[9])}</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>`;
            });
            if (html) {
                $(`#video_course_section #video_course_list`).html(html);
                $(`#video_course_section`).show();
            }
        },
        `json`
    );
}

function showVideoCourseDetails(vdco_id) {
    showHideLoader(true);
    $.get(`/api/v3/cart/exam_package/0?vdco_id=${vdco_id}`,
        function (resp) {
            const vdco_details = resp.result.data.video_course_details;
            console.log(vdco_details);

            let image_url = window.innerWidth >= 600 ? vdco_details[2] ? vdco_details[2] : vdco_details[3] : vdco_details[3];
            let price_html = ``;
            let offer_percentage_html = ``;

            let add_to_cart_html = `
                <a class="modal_buy_now btn btn-sm" href="/cart/exam_package/0?l2_id=${L2_ID}&vdco_id=${vdco_id}">Buy Now</a>
                <button class="modal_add_to_card btn btn-sm" onclick="addToCart(this, 'vdco_id', ${vdco_id})">
                    Add to cart
                </button>`;

            if (vdco_details[4] !== vdco_details[5]) {
                const offer_percentage = parseInt(100 - ((vdco_details[4] * 100) / vdco_details[5]));
                price_html = `
                    <p class="price font-weight-bold" style="font-size: 20px;">
                        <span class="text-dark" style="text-decoration: line-through;">₹${vdco_details[5]}</span>
                        <small> ₹${vdco_details[4]}</small>
                    </p>`;
                offer_percentage_html = `
                    <p class="btn btn-success btn-sm" style="font-weight: 700; font-size: 14px;">
                        ${offer_percentage}% Off
                    </p>`;
            } else {
                price_html = `
                    <p class="price" style="font-size: 20px;">
                        ₹${vdco_details[4]}
                    </p>`;
            }

            let course_highlight_html = ``;
            if (vdco_details[10].length) {
                $.each(vdco_details[10], function (indexInArray, course_highlight) {
                    course_highlight_html += `
                        <p class="course_highlight_text">
                            <img class="static_img_icon" src="/static/images/l2_page/star_icon.png">
                            ${course_highlight}
                        </p>
                    `;
                });
            }

            let product_details_html = `
                <div class="row align-items-center">
                    <div class="col-12">
                        <div class="courses-image">
                            <img class="img-responsive rounded" src="${image_url}" alt="image">
                        </div>
                    </div>
                    <div class="col-12">
                        <div class="courses-content pt-3">
                            <h4 class="font-weight-bold">
                                ${vdco_details[1]}
                            </h4>
                            <div class="product_details_popup_bottom_line"></div>
                            <p>
                                ${price_html}
                                ${add_to_cart_html}
                            </p>
                            ${offer_percentage_html}
                            <p class="btn btn-sm btn-warning font-weight-bold">
                               <i class='flaticon-agenda'></i> ${vdco_details[6].length} Videos
                            </p>
                            <div class="product_details_popup_bottom_line"></div>
                            <h5 class="font-weight-bold">
                            Course Highlights:
                            </h5>
                            ${course_highlight_html}
                            <div class="product_details_popup_bottom_line"></div>
                        </div>
                    </div>
                </div>`;

            $(`#product_details_popup #product_details`).html(product_details_html);

            
            let product_content_html = ``;
            $.each(vdco_details[6], function (indexInArray, video_details) {
                let course_purchased_or_video_free = vdco_details[7] || video_details[4];
                product_content_html += `
                    <div class="col-12">
                        <div class="single-courses-item ${course_purchased_or_video_free ? '' : 'video_courses_accordion_card_purchase'}" onclick="playVideoCourseVideo(${vdco_details[0]}, ${vdco_details[7]}, ${video_details[0]}, '${utf8ToBase64(video_details[1])}', ${video_details[4]})">
                            <div class="row align-items-center">
                                <div class="col-3 col-md-2">
                                    <div class="courses-image" style="min-height: 3em; background: url(/static/images/wl_admin/iphone-spinner.gif); background-position: center; background-repeat: no-repeat; min-width: 3em; align-content: center; background-size: 50%;">
                                        <img class="img-responsive rounded" src="${video_details[3]}" alt="image">
                                    </div>
                                </div>
                                <div class="col-7 col-md-9">
                                    <div class="courses-content">
                                        <h6 class="font-weight-bold">${video_details[1]}</h6>
                                        <ul class="courses-content-footer d-flex justify-content-between align-items-center">
                                            <li><i class='flaticon-time'></i> ${timeConversionInMinsGivenInSeconds(video_details[2])}</li>
                                        </ul>
                                    </div>
                                </div>
                                <div class="col-2 col-md-1">
                                    <img class="img-responsive" src="/static/images/l2_page/play_vdo_icon_free.png" alt="image" style="${course_purchased_or_video_free ? '' : 'opacity: 0.5'}">
                                </div>
                            </div>
                        </div>
                    </div>`;
            });

            product_content_html = `
                <div class="row">
                    ${product_content_html}
                </div>`;

            $(`#product_details_popup #product_content`).html(product_content_html);
            $('#product_details_container').show();
            $(`#product_details_popup`).show();
            showHideLoader(false);
        },
        'json'
    );
}

function playVideoCourseVideo(vdco_id, vdco_purchased, video_id, video_name, is_video_free) {
    if (!vdco_purchased && !is_video_free) {
        window.location.href = `/cart/exam_package/0?l2_id=${L2_ID}&vdco_id=${vdco_id}`;
    }

    // If user is not logged in, then it will redirect the user to the login page and once login then will open the L2 page.
    if (!getCookie('eg_user')) {
        alert("Please login or sign up to access this video.");
        return;
    }

    const data = {
        'action': 'get_video_course_selected_video_play_url',
        'course_id': vdco_id,
        'video_id': video_id,
    }

    showHideLoader(true);
    $.post(`/api/v2/android/generic_handler`, data,
        function (resp) {
            if (resp.status) {
                video_url = resp.result.data;
                let digest = JSON.parse(atob((new URLSearchParams((new URL(resp.result.data)).search)).get('digest')));
                updateEgVideoPlayerHTML(digest, encodeDataToString(base64ToUtf8(video_name)));
                if (window.innerWidth <= 600) {
                    $("#video_player_mod        al .modal-dialog").css("max-width", "100%");
                }
                $('#video_player_modal').modal('show');
                $(`#product_details_popup`).hide();
                showHideLoader(false);
            } else {
                alert(resp.msg);
            }
        },
        "json"
    );
}

function triggerVideoPlayerModalClose() {
    $(`#product_details_popup`).show();
    let video_player = $('#video_player_modal video');
    if (video_player.length) {
        video_player[0].pause();
        let source_element = video_player.find('source');
        if (source_element.length) {
            source_element.attr('src', '');
        }
    }
}

function showEbookCourseDetails(ebco_id) {
    showHideLoader(true);
    $.get(`/api/v3/cart/exam_package/0?ebco_id=${ebco_id}`,
        function (resp) {
            const ebco_details = resp.result.data.ebook_course_details;
            console.log(ebco_details);

            let image_url = window.innerWidth >= 600 ? ebco_details[2] ? ebco_details[2] : ebco_details[3] : ebco_details[3];
            let price_html = ``;
            let offer_percentage_html = ``;

            let add_to_cart_html = `
                <a class="modal_buy_now btn btn-sm" href="/cart/exam_package/0?l2_id=${L2_ID}&ebco_id=${ebco_id}">Buy Now</a>
                <button class="modal_add_to_card btn btn-sm" onclick="addToCart(this, 'ebco_id', ${ebco_id})">
                    Add to cart
                </button>
                `;

            if (ebco_details[4] !== ebco_details[5]) {
                const offer_percentage = parseInt(100 - ((ebco_details[4] * 100) / ebco_details[5]));
                price_html = `
                    <p class="price font-weight-bold" style="font-size: 20px;">
                        <span class="text-dark" style="text-decoration: line-through;">₹${ebco_details[5]}</span>
                        <small> ₹${ebco_details[4]}</small>
                    </p>`;
                offer_percentage_html = `
                    <p class="btn btn-success btn-sm" style="font-weight: 700; font-size: 14px;">
                        ${offer_percentage}% Off
                    </p>`;
            } else {
                price_html = `
                    <p class="price" style="font-size: 20px;">
                        ₹${ebco_details[4]}
                    </p>`;
            }

            let course_highlight_html = ``;
            if (ebco_details[9].length) {
                $.each(ebco_details[9], function (indexInArray, course_highlight) {
                    course_highlight_html += `
                        <p class="course_highlight_text">
                            <img class="static_img_icon" src="/static/images/l2_page/star_icon.png">
                            ${course_highlight}
                        </p>
                    `;
                });
            }

            let product_details_html = `
                <div class="row align-items-center">
                    <div class="col-12">
                        <div class="courses-image">
                            <img class="img-responsive rounded" src="${image_url}" alt="image">
                        </div>
                    </div>
                    <div class="col-12">
                        <div class="courses-content pt-3">
                            <h4 class="font-weight-bold">
                                ${ebco_details[1]}
                            </h4>
                            <div class="product_details_popup_bottom_line"></div>
                            <p>
                                ${price_html}
                                ${add_to_cart_html}
                            </p>
                            ${offer_percentage_html}
                            <p class="btn btn-sm btn-warning font-weight-bold">
                               <i class='flaticon-agenda'></i> ${ebco_details[6].length} eBooks
                            </p>
                            <div class="product_details_popup_bottom_line"></div>
                            <h5 class="font-weight-bold">
                            Course Highlights:
                            </h5>
                            ${course_highlight_html}
                            <div class="product_details_popup_bottom_line"></div>
                        </div>
                    </div>
                </div>`;

            $(`#product_details_popup #product_details`).html(product_details_html);


            let product_content_html = ``;
            $.each(ebco_details[6], function (indexInArray, pdf_details) {
                let course_purchased_or_video_free = ebco_details[7] || pdf_details[2];
                product_content_html += `
                    <div class="col-12">
                        <div class="single-courses-item ${course_purchased_or_video_free ? '' : 'video_courses_accordion_card_purchase'}">
                            <div class="row align-items-center">
                                <div class="col-2 col-md-1 text-center">
                                    <img class="img-responsive rounded" src="/static/images/l2_page/pdf_file_icn.png" alt="image">
                                </div>
                                <div class="col-8 col-md-10">
                                    <div class="courses-content">
                                        <h6 class="font-weight-bold">${pdf_details[1]}</h6>
                                    </div>
                                </div>
                                <div class="col-2 col-md-1">
                                    <img class="img-responsive" src="/static/images/l2_page/ebco_eye_icon.png" alt="image" style="${course_purchased_or_video_free ? '' : 'opacity: 0.5'}"  onclick="openPdfViewer(${ebco_id}, '${pdf_details[0]}', ${pdf_details[2]}, ${ebco_details[7]}, null, false, null)">
                                </div>
                            </div>
                        </div>
                    </div>`;
            });

            product_content_html = `
                <div class="row">
                    ${product_content_html}
                </div>`;

            $(`#product_details_popup #product_content`).html(product_content_html);
            $('#product_details_container').show();
            $(`#product_details_popup`).show();
            showHideLoader(false);
        },
        'json'
    );
}

function openPdfInModal(pdf_view_url, modal_element) {
	$(modal_element).find('.modal-dialog').css('width', '90%');
	// reset pdf canvas value to default
	[PDF_PATH, PDF_DOC, PAGE_NUMBER, scale] = [null, null, 1, 0.92];
	pdfViewer(pdf_view_url);
	$(modal_element).modal('show');
    $(`#product_details_popup`).hide();
	setTimeout(() => {
		$('#pdf-viewer button').tooltip();
	}, 200);
}

function openPdfViewer(course_id, dropbox_file_id, check_free_Status, check_paid_status, video_id = null, is_download = false, live_class_id = null) {
    // The function is used for showing Live Class Courses, E-Library and Video Courses(Study Material) PDF, if video_id = null and live_class_id = null then the function is used for E-library otherwise used for Video Courses (video_id !== null) or Live Class Courses (live_class_id !== null).
    if (!check_free_Status && !check_paid_status) {
        return;
    }
    if (!check_paid_status && !check_free_Status) {
        location.href = `/cart/exam_package/0?l2_id=${L2_ID}&${video_id ? 'vdco_id' : live_class_id ? 'lcco_id' : 'ebco_id'}=${course_id}`;
        return;
    }
    // If user is not logged in, then it will redirect the user to the login page and once login then will open the L2 page.
    if (!getCookie('eg_user')) {
        alert("Please login or sign up to access this PDF.", video_id ? "vdco_id=" + course_id : live_class_id ? "lcco_id=" + course_id : "ebco_id=" + course_id);
        return;
    }
    // Hide scroller
    document.body.style.overflowY = 'hidden';
    let req_parms = {};
    if (video_id) {
        req_parms = {
            action : 'get_study_material_dropbox_file_url',
            course_id : course_id,
            video_id: video_id,
            dropbox_file_id : dropbox_file_id
        }
    } else if (live_class_id) {
        req_parms = {
            action : 'get_live_class_study_material_dropbox_file_url',
            course_id : course_id,
            live_class_id: live_class_id,
            dropbox_file_id : dropbox_file_id
        }
    } else {
        req_parms = {
            action : 'get_ebook_course_selected_ebook_open_url',
            course_id : course_id,
            dropbox_ebook_file_id : dropbox_file_id
        }
    }

    showHideLoader(true);

    $.post(`/api/v2/android/generic_handler`, req_parms,
        function (resp) {
            if (resp.status) {
                let pdf_view_url = video_id || live_class_id ? resp.result.data.dropbox_temp_link : resp.result.data;
                if (is_download === true) {
                    window.open(pdf_view_url, '_blank');
                } else {
                    openPdfInModal(pdf_view_url, '#pdf_view_modal');
                }
            } else {
                alert(resp.msg);
            }
        },
        "json"
    );
}

function getPopularEbookCourseData() {
    const data = {
        'action': 'get_ebook_courses_with_l2_id',
        'l2_id': L2_ID
    };
    return $.post(`/api/v3/android/generic_handler`, data,
        function (resp) {
            const data = resp.result.data;
            let html = ``;
            $.each(data, function (_, ebco_details) {
                const image_url = window.innerWidth >= 600 ? ebco_details[4] : ebco_details[2];
                let price_html = `<span class="btn btn-success btn-sm mb-4" style="font-weight: 700; font-size: 14px;">Free</span>`;
                if (!ebco_details[8]) {
                    if (ebco_details[5] !== ebco_details[6]) {
                        const offer_percentage = parseInt(100 - ((ebco_details[6] * 100) / ebco_details[5]));
                        price_html = `
                            <span class="price">
                                <span class="text-dark" style="text-decoration: line-through;">₹${ebco_details[5]}</span>
                                <small> ₹${ebco_details[6]}</small>
                            </span>
                            <span class="btn btn-success btn-sm mb-4" style="font-weight: 700; font-size: 14px;">
                                ${offer_percentage}% Off
                            </span>`;
                    } else {
                        price_html = `
                            <span class="price">
                                ₹${ebco_details[6]}
                            </span>`;
                    }
                }

                html += `
                    <div class="col-lg-4 col-md-6">
                        <div class="single-courses-item" onclick="showEbookCourseDetails(${ebco_details[0]})">
                            <div class="row align-items-center">
                                <div class="col-12">
                                    <div class="courses-image">
                                        <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}" alt="image">
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="courses-content">
                                        ${price_html}
                                        <h3>
                                            ${ebco_details[1]}
                                        </h3>
                                        <ul class="courses-content-footer d-flex justify-content-between align-items-center text-dark">
                                            <li><i class='flaticon-agenda'></i> ${ebco_details[3]} eBook</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>`;
            });
            if (html) {
                $(`#ebook_course_section #ebook_course_list`).html(html);
                $(`#ebook_course_section`).show();
            }
        },
        `json`
    );
}

function generateL4L5Section(l3_id, l4_data_ds) {
    getTestseriesPackageData(l3_id);
    let l4_l5_html = '';
    $.each(l4_data_ds, function (l4_index, l4_details) {
        const total_l5s = l4_details.L5.length;
        if (total_l5s === 0) return;
        let l5_html = ``;
        $.each(l4_details.L5, function (l5_index, l5_details) {
            const l5_unlocked = l5_details[5];
            let start_test_btn_html = `
                <button class="btn btn-sm btn-warning fw-bolder p-1 mb-4" style="opacity: 0.5"><i class="flaticon-lock"></i> Unlock</button>
            `;
            if (l5_unlocked) {
                start_test_btn_html = `
                    <a href="${l5_unlocked}" class="btn btn-sm btn-success fw-bolder p-1 mb-4">Attempt</a>
                `;
                if (l5_details[7]) {
                    start_test_btn_html = `
                        <a href="${l5_unlocked}" class="btn btn-sm btn-info fw-bolder p-1 mb-4">Re attempt</a>
                    `;
                }
            }
            let lang_supported = ``;
            $.each(JSON.parse(l5_details[6]), function (index, lang_code) { 
                lang_supported += `<span class="lang_style new_abc mx-auto" title="${languages_map[lang_code].fullname}">${languages_map[lang_code].symbol}</span>`;
            });
            l5_html += `
                <div class="${total_l5s > 1 ? 'col-md-6' : 'col-12' }">
                    <div class="single-courses-item ${l5_unlocked ? '' : 'video_courses_accordion_card_purchase'}" ${!l5_unlocked ? `onclick="scrollToDivNav('online_testseries_package_section')"` : ``}>
                        <div class="row align-items-center">
                            <div class="col-12 col-md-9">
                                <div class="courses-content">
                                    <h6 class="font-weight-bold">${l5_details[0]}</h6>
                                    <p>
                                        ${lang_supported}
                                    </p>
                                    <ul class="courses-content-footer d-flex">
                                        <li><i class="flaticon-agenda"></i> ${l5_details[1]} Questions</li>
                                        <li><i class="flaticon-tick"></i> ${l5_details[2]} Marks</li>
                                        <li><i class="flaticon-time"></i> ${parseInt(l5_details[3] / 60)} Mins.</li>
                                    </ul>
                                </div>
                            </div>
                            <div class="col-12 col-md-3 text-center">
                                ${start_test_btn_html}
                            </div>
                        </div>
                    </div>
                </div>`;
        });
        l4_l5_html += `
            <li class="accordion-item">
                <a class="accordion-title ${total_l5s === 1 ? 'active': ''}" href="javascript:void(0);">
                    <i class='bx bx-chevron-down'></i>
                    ${l4_details.name}
                    ${
                        total_l5s > 1 ? `<p class="fw-semibold">${total_l5s} Test Papers</p>` : ``
                    }
                </a>
                <div class="accordion-content ${total_l5s === 1 ? 'show' : ''}">
                    <div class="row justify-content-center">
                        ${l5_html}
                    </div>
                </div>
            </li>`;
    });
    $(`#online_testseries_L4_L5_list`).html(l4_l5_html);
    $('.accordion .accordion-title').on('click', function () {
        // Adds Active Class
        $(this).toggleClass('active');
        // Expand or Collapse This Panel
        $(this).next().slideToggle('fast');
        // Hide The Other Panels
        $('.accordion-content').not($(this).next()).slideUp('fast');
        // Removes Active Class From Other Titles
        $('.accordion-title').not($(this)).removeClass('active');
    });
}

function getL3Data() {
    return $.get(`/api/v2/ecatalog/L3/${L2_ID}`,
        function (resp) {
            const data = resp.result.data;
            let l3_html = ``;
            $.each(data.L3, function (l3_index, l3_details) { 
                l3_html += `
                    <li id="ts_l4_id_${l3_details.id}" class="${l3_index === 0 ? 'current' : ''} mb-4" style="min-width: 100px;" onclick="getL4Data(${l3_details.id});">
                        <a href="javascript:void(0)"><i class='bx bx-flag'></i> <span>${l3_details.name}</span></a>
                    </li>
                    `;
                if (l3_index === 0) {
                    generateL4L5Section(l3_details.id, l3_details.L4);
                }
            });
            $(`#online_testseries_L3_list`).html(l3_html);
            $(`#online_testseries_L3_section`).show();
        },
        `json`
    );
}

function onChangeTsPack(package_bundle_id) {
    const selected_package_details = decodeStringToObject($(`#ts_package_bundle_${package_bundle_id} select`).val())
    console.log(selected_package_details);
    let price_html = `
        <span class="price">
            ₹${selected_package_details[1]}
        </span>`;
    if (selected_package_details[1] !== selected_package_details[0]) {
        const offer_percentage = parseInt(100 - ((selected_package_details[0] * 100) / selected_package_details[1]));
        price_html = `
            <span class="price">
                <span class="text-dark" style="text-decoration: line-through;">₹${selected_package_details[1]}</span>
                <small> ₹${selected_package_details[0]}</small>
                <span class="btn btn-success btn-sm" style="font-weight: 700; font-size: 14px;">
                    ${offer_percentage}% Off
                </span>
            </span>
            <br/>
            <a class="modal_buy_now btn btn-sm" href="${selected_package_details[3]}">Buy Now</a>
            <button class="modal_add_to_card btn btn-sm" onclick="addToCart(this, 'ts_pack_id', ${selected_package_details[3].split('/').slice(-1)[0]})">
                Add to cart
            </button>`;
    }
    $(`#ts_package_bundle_${package_bundle_id} .price_container`).html(price_html);
}

function getTestseriesPackageData(l3_id) {
    return $.get(`/api/v2/ecatalog/unlock/${l3_id}`,
        function (resp) {
            $(`#online_testseries_package_list`).html('');

            const data = resp.result.data;
            let ts_bundle_id_package_mapping = {};
            $.each(data.data, function (indexInArray, package_data) { 
                if (!ts_bundle_id_package_mapping[package_data[5]]) {
                    ts_bundle_id_package_mapping[package_data[5]] = [];
                }
                ts_bundle_id_package_mapping[package_data[5]].push(package_data);
            });
            console.log(ts_bundle_id_package_mapping);

            let html = ``;
            $.each(data.meta, function (package_bundle_id, package_bundle_data) { 
                const descendents = JSON.parse(package_bundle_data.desc).descendents
                ts_package_dropdown_html = ``;
                $.each(ts_bundle_id_package_mapping[package_bundle_id], function (_, package_details) { 
                    console.log(package_details);
                    ts_package_dropdown_html += `
                        <option value="${encodeDataToString(package_details)}">
                            ${convertDays(package_details[2])}
                        </option>`;
                });
                ts_package_dropdown_html = `
                    <select class="form-control form-select form-select-sm mb-3" onchange="onChangeTsPack(${package_bundle_id})">
                        ${ts_package_dropdown_html}
                    </select>`;

                html = `
                    <div id="ts_package_bundle_${package_bundle_id}" class="col-md-6">
                        <div class="single-courses-item">
                            <div class="row align-items-center">
                                <div class="col-12 col-md-4">
                                    <div class="courses-image">
                                        <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="/static/images/L2BundlePackage/test_series_pack.png" alt="image">
                                    </div>
                                </div>
                                <div class="col-12 col-md-8">
                                    <div class="courses-content">
                                        <h3>
                                            ${package_bundle_data.name}
                                        </h3>
                                        <p>${package_bundle_data.test_total} Tests covered</p>
                                        <p>
                                            <span class="fw-bolder">Validity</span>
                                            ${ts_package_dropdown_html}
                                        </p>
                                        <span class="price_container">
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>`;
                $(`#online_testseries_package_list`).append(html);
                setTimeout(() => {
                    $(`#ts_package_bundle_${package_bundle_id} select`).trigger('change');
                }, 100);
            });
            if (data.meta) {
                $(`#online_testseries_package_section`).show();
            }
        },
        `json`
    );
}

function getL4Data(l3_id) {
    showHideLoader(true);
    return $.get(`/api/v2/ecatalog/L4/${L2_ID}/${l3_id}`,
        function (resp) {
            const data = resp.result.data;
            generateL4L5Section(l3_id, data);
            $(`#online_testseries_L3_list li.current`).removeClass('current');
            $(`#online_testseries_L3_list .ts_l4_id_${l3_id}`).addClass('current');
            showHideLoader(false);
        },
        `json`
    );
}

function scrollToDivNav(id) {
    offset_height_header = $('#Tst_Fixed_navbar').height();
    offset_top = $(`#${id}`).offset().top;

    $('html,body').animate({ scrollTop: offset_top - offset_height_header }, 'slow');
}

$.when(getLanguageMap()).done(function () {
    $.when(
        getPopularExams(),
        getUpcomingExams(),
        getL2ProductStats(),
        // getPopularLiveClassData(),
        getPopularVideoCourseData(),
        getPopularEbookCourseData(),
        getL3Data(),
    ).done(function () {
        showHideLoader(false);
    });
});