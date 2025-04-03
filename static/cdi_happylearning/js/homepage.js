function getOfferBanner() {
    return $.get(`/api/v3/offers`,
        function (resp) {
            let html = ``;
            $.each(resp.result.data, function (_, data) {
                const image_urls = JSON.parse(data[0]).image_urls;
                const image_url = window.innerWidth >= 600 ? image_urls[0] : image_urls[1];
                const target_url = data[2] ? `/cart/exam_package/${data[2]}?source=homepage_banner` : '#';
                html += `
                    <a href="${target_url}">
                        <img src="${image_url}" style="min-height:200px;" alt="image">
                    </a>`;
            });
            $('#offer_slider').html(html).owlCarousel({
                loop: true,
                nav: false,
                dots: true,
                autoplayHoverPause: true,
                autoplay: true,
                lazyLoad: true,  // Ensures images load properly
                autoHeight: true,
                items: 1
            });
        },
        `json`
    );
}

function getStatData() {
    return $.get(`/api/v1/ecatalog/L0?action=get_count_for_t2`,
        function (resp) {
            const data = resp.result.data;
            $(`#total_user`).html((data.users_month).toLocaleString());
            $(`#total_exam`).html((data.exams_covered).toLocaleString());
            $(`#total_live_class`).html((data.products.total_live_classes_courses).toLocaleString());
            $(`#total_vdo`).html((data.products.total_video_courses).toLocaleString());
            $(`#total_ebook`).html((data.products.total_e_book_courses).toLocaleString());
            $(`#total_test`).html((data.tests_available).toLocaleString());
        },
        `json`
    );
}

function getTestseriesStatData() {
    const data = {
        'action': 'get_testseries_data_with_l1_id',
        'l1_id': -1
    };
    return $.post(`/api/v3/android/generic_handler`, data,
        function (resp) {
            const data = resp.result.data;
            const quizes_count = data.quizes_count;
            const tag_wise_test_count = data.tag_wise_test_count;
            let html = ``;
            $.each(tag_wise_test_count, function (tag_name, test_count) {
                html += `
                    <p>
                        <img class="mx-2" src="/static/eg_dynamics_page/images/check_icon.png" alt="check">
                        <span style="font-weight: 600;">${test_count.toLocaleString()}+</span>
                        <span style="font-weight: 400;"> ${tag_name}</span>
                    </p>`;
            });
            $(`#tag_wise_test_count_stat_container`).html(html);
        },
        `json`
    );
}

function getPopularLiveClassData() {
    const data = {
        'action': 'get_live_class_courses_with_l2_id',
        'l1_id': -1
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
                                        <a href="/tests/${lcco_details[13]}/${seoTransform(lcco_details[14])}?lcco_id=${lcco_details[0]}" class="link-btn"></a>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="courses-content">
                                        ${price_html}
                                        <a href="/tests/${lcco_details[13]}/${seoTransform(lcco_details[14])}?lcco_id=${lcco_details[0]}">
                                            <h3>
                                                ${lcco_details[14]}: ${lcco_details[1]}
                                            </h3>
                                        </a>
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
                $(`#popular_live_class_section #popular_live_class_list`).html(html);
                $(`#popular_live_class_section`).show();
            }
        },
        `json`
    );
}

function getPopularVideoCourseData() {
    const data = {
        'action': 'get_video_courses_with_l2_id',
        'l1_id': -1
    };
    return $.post(`/api/v3/android/generic_handler`, data,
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
                        <div class="single-courses-item">
                            <div class="row align-items-center">
                                <div class="col-12">
                                    <div class="courses-image">
                                        <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}" alt="image">
                                        <a href="/tests/${vdco_details[11]}/${seoTransform(vdco_details[12])}?vdco_id=${vdco_details[0]}" class="link-btn"></a>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="courses-content">
                                        ${price_html}
                                        <a href="/tests/${vdco_details[11]}/${seoTransform(vdco_details[12])}?vdco_id=${vdco_details[0]}">
                                            <h3>
                                                ${vdco_details[12]}: ${vdco_details[1]}
                                            </h3>
                                        </a>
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
                $(`#popular_video_course_section #popular_video_course_list`).html(html);
                $(`#popular_video_course_section`).show();
            }
        },
        `json`
    );
}

function getPopularEbookCourseData() {
    const data = {
        'action': 'get_ebook_courses_with_l2_id',
        'l1_id': -1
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
                    <div class="single-courses-item">
                        <div class="row align-items-center">
                            <div class="col-12">
                                <div class="courses-image">
                                    <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}" alt="image">
                                    <a href="/tests/${ebco_details[9]}/${seoTransform(ebco_details[10])}?ebco_id=${ebco_details[0]}" class="link-btn"></a>
                                </div>
                            </div>
                            <div class="col-12">
                                <div class="courses-content">
                                    ${price_html}
                                    <a href="/tests/${ebco_details[9]}/${seoTransform(ebco_details[10])}?ebco_id=${ebco_details[0]}">
                                        <h3>
                                            ${ebco_details[10]}: ${ebco_details[1]}
                                        </h3>
                                    </a>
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
                $(`#popular_ebook_course_section #popular_ebook_course_list`).html(html);
                $(`#popular_ebook_course_section`).show();
            }
        },
        `json`
    );
}

function getPopularExams() {
    return $.get(`/api/v2/live_stats?p=homepage_popular_exams`,
        function (resp) {
            const trending_l2s = JSON.parse(resp.result.data.trending_l2s);
            let html2 = ``;
            $.each(trending_l2s, function (index, exam_details) {
                html2 += `
                    <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="col-md-3 col-lg-2 text-center bg-white p-4 m-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);" onclick="window.location.href='${exam_details.url}'">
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
                    <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="col-md-3 col-lg-2 text-center bg-white p-4 m-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);" onclick="window.location.href='${exam_url}'">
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

function generateCardHtmlForExam(exam_name, exam_url, image_url, sub_title_html) {
    image_url = image_url !== null ? image_url : `/static/cdi_happylearning/images/ks-default-image.svg`;

    let html = `
    <div class="col-lg-3 col-sm-6 col-md-6">
        <div class="single-categories-box" style="min-height: 250px;">
            <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${image_url}" alt="image">
            <div class="content">
                <h3>${exam_name}</h3>
                ${sub_title_html}
            </div>
            <a href="${exam_url}" class="link-btn"></a>
        </div>
    </div>`;
    return html;
}

function getL0L1Productwise(product_name) {
    const data = {
        'action': 'get_testseries_data_with_l1_id',
        'l1_id': -1
    };
    const subaction = `get_${product_name}_data`;
    const target_parent_elem = $(`#ks-all_${product_name}_exams`);
    const target_elem = $(`#all_${product_name}_l0s_container`);
    return $.get(`/api/v1/generic_handler?action=get_product_data_on_homepage&sub_action=${subaction}`,
        function (resp) {
            const data = resp.result.data;
            if (!data.length) {
                return;
            }

            let html = ``;
            const total_l0s = data.length;
            $.each(data, function (index, l0_data) {
                const total_l1s = l0_data[3].length;
                const exam_id = l0_data[0];
                const exam_name = l0_data[1];

                if (total_l1s === 0) {
                    return;
                }

                if (total_l0s === 1) {
                    $.each(l0_data[3], function (_, l1_data) {
                        let exam_url = `/ecatalog/${l1_data[0]}/${seoTransform(l1_data[1])}`;
                        html += generateCardHtmlForExam(l1_data[1], exam_url, null, '');
                    });
                } else {
                    let exam_url = `/exams/${seoTransform(exam_name)}/${exam_id}`;
                    html += generateCardHtmlForExam(l0_data[1], exam_url, l0_data[2], `<span>${l0_data[3].length} Exams Covered</span>`);
                }
            });
            target_parent_elem.show();
            target_elem.html(html);
        },
        `json`
    );
}

function getLatestBlog() {
    return $.get(`https://blog.happylearning.in/wp-json/wp/v2/posts?per_page=3&_embed`,
        function (posts) {
            let first_article_html = ``;
            let other_article_html = ``;
            $.each(posts, function (index, post) {
                let title = post.title.rendered;
                let link = post.link;
                let featured_image = post._embedded?.["wp:featuredmedia"]?.[0]?.source_url || `/static/cdi_happylearning/images/default_blog_image.png`;
                let publish_date = localDatetimeString(post.date);
                let author_name = post._embedded?.author?.[0]?.name || "Unknown";
                let author_avatar = post._embedded?.author?.[0]?.avatar_urls?.["96"] || `/static/cdi_happylearning/images/user/user1.jpg`;

                if (index === 0) {
                    first_article_html += `
                        <div class="col-lg-8 col-md-12">
                            <div class="single-blog-post-item">
                                <div class="post-image">
                                    <a href="${link}" class="d-block">
                                        <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${featured_image}" alt="image">
                                    </a>
                                </div>
                                <div class="post-content">
                                    <h3><a href="${link}">${title}</a></h3>
                                    <ul class="post-content-footer d-flex align-items-center">
                                        <li>
                                            <div class="post-author d-flex align-items-center">
                                                <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${author_avatar}" class="rounded-circle" alt="image">
                                                <span>${author_name}</span>
                                            </div>
                                        </li>
                                        <li><i class='flaticon-calendar'></i> ${publish_date}</li>
                                    </ul>
                                </div>
                            </div>
                        </div>`;
                } else {
                    other_article_html += `
                        <div class="col-lg-12 col-sm-6 col-md-6">
                            <div class="single-blog-post-item">
                                <div class="post-image">
                                    <a href="${link}" class="d-block">
                                        <img class="lazy_img_ks" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" data-src="${featured_image}" alt="image">
                                    </a>
                                </div>
                                <div class="post-content">
                                    <h3><a href="${link}">${title}</a></h3>
                                </div>
                            </div>
                        </div>`;
                }
            });
            const html = `
                ${first_article_html}
                <div class="col-lg-4 col-md-12">
                    <div class="blog-post-list">
                        <div class="row">
                            ${other_article_html}
                        </div>
                    </div>
                </div>
                `;
            $(`#blog_article_container`).html(html);
        },
        `json`
    );
}

$.when(getLanguageMap()).done(function () {
    $.when(
        getOfferBanner(),
        getPopularExams(),
        getUpcomingExams(),
        getStatData(),
        getPopularLiveClassData(),
        getPopularVideoCourseData(),
        getPopularEbookCourseData(),
        getTestseriesStatData(),
        getL0L1Productwise('live_class'),
        getL0L1Productwise('video_course'),
        getL0L1Productwise('ebook'),
        getL0L1Productwise('test_series'),
        getLatestBlog()
    ).done(function () {
        showHideLoader(false);
    });

});