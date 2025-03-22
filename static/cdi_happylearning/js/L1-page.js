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

function getL1List() {
    const splitted_pathname = window.location.pathname.split('/');
    const l1_id = splitted_pathname[2];
    return $.get(`/api/v1/ecatalog/L2/${l1_id}`,
        function (resp) {
            let html = ``;
            $.each(resp.result.data, function (index, exam_details) {
                const exam_name = exam_details[0];
                const exam_url = exam_details[1];
                const image_url = exam_details[3] || `/static/cdi_happylearning/images/ks-default-image.svg`;
                html += `
                    <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="col-md-3 col-lg-2 text-center bg-white p-4 m-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);" onclick="window.location.href='${exam_url}'">
                        <a href="${exam_url}">
                            <img style="max-width: 60px; max-height: 60px" src="${image_url}">
                            <p class="mt-3 mb-1 text-dark font-weight-bold">${exam_name}</p>
                        </a>
                    </div>
                `;
            });

            $(`#l1s_list_container`).html(html);
            $(`#ks-l1s_list`).show();
        },
        `json`
    );
}

$.when(
    getPopularExams(),
    getUpcomingExams(),
    getL1List(),
).done(function () {
    showHideLoader(false);
});
