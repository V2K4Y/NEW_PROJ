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
                    <div class="col-6 col-md-3 col-lg-3">
                        <div onmouseenter="(()=>{ this.style.border = '1px solid #FF9D9A' })()" onmouseleave="(()=>{ this.style.border = '' })()" class="text-center bg-white p-4 mb-4" style="filter: drop-shadow(rgba(0, 0, 0, 0.15) 0px 0px 5.37778px);" onclick="window.location.href='${exam_url}'">
                            <a href="${exam_url}">
                                <img style="max-width: 60px; max-height: 60px" src="${image_url}">
                                <p class="mt-3 mb-1 text-dark font-weight-bold">${exam_name}</p>
                            </a>
                        </div>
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
