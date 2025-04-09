"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

window.onload = init();

function init() {
    getL2Exams();
}

function getL2Exams(page_id = 1) {
    var url = `/wl_admin/content/recent_exams?action=get_l2_exams&page=${page_id}`;

    $.get(url, function(response) {
        var json_data = response.result.data;

        var html_table = "", html_footer = "";
        if(json_data['count']) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results'], page_id);

            // Update pagination numbers with correct URLs
            var no_of_pages = Math.ceil(json_data['count'] / 50);
            if (no_of_pages > 1) {
                // Show pagination only if number of pages is greater than 1
                var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                $.each(pages_with_pagination, function(_, data){
                    if(isNaN(data)) {
                        html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                    } else {
                        html_footer += `
                            <li onclick="getL2Exams(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                <a class="page-link">${data}</a>
                            </li>`;
                    }
                });
                html_footer = `
                    <nav aria-label="..." style="float:${getCookie('lang') === '15' ? 'left' : 'right'};">
                        <ul class="pagination">
                            ${html_footer}
                        </ul>
                    </nav>`;
            }
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Activity</div>
                </div>`;
        }
        $('#l2_exam_card .card-body').html(html_table);                                         // Update table
        $("#l2_exam_card .card-footer").html(html_footer);                                      // Update footer
        $('#l2_exam_card').fadeTo(500, 1);                                                      // Fade-in card
    });
    window.scrollTo(0, 0);
}

function generateTableHTML(filter_data, current_page) {
    var html = "";
    $.each(filter_data['exam_data'], function (index, node) {
        let app_package_html = '';
        $.each(node[5], function(_, package_name) {
            app_package_html += package_name != null ? `<a href="https://play.google.com/store/apps/details?id=${package_name}" target="_blank">${package_name}</a><br>` : '<p class="text-danger">Unavailable </p>'
        });
        html += `
            <tr>
                <td>${index + 1 + (current_page - 1) * 50}</td>
                <td>${node[0]}</td>
                <td>${node[1]}</td>
                <td>${node[2]}</td>
                <td>${filter_data['test_count_data'][node[4]] || 0}</td>
                <td style="min-width: 8em;">
                    <div>${localDatetimeString(node[3])}</div>
                    <div class="small text-muted">${getTimeDifferenceFromCurrentTime(node[3])}</div>
                </td>
                <td>${app_package_html}</td>
            </tr>`;
    });
    html = `
        <div class="col-12">
            <table class="table table-responsive-xl table-bordered animated fadeIn text-center">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>L0 Name</th>
                        <th>L1 Name</th>
                        <th>Exam Name</th>
                        <th>Test Count</th>
                        <th>Exam Creation Date</th>
                        <th>App Package</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}


// ################################### UTILITY FUNCTIONS ##############################################

function downloadCsv() {
    // Download Csv file for page data
    var url = `/wl_admin/content/recent_exams?action=get_l2_exams&page=1&limit=ALL`;
    $.get(url, function(response) {
        var json_data = response.result.data;
        let page_data = json_data['paged_results'];
        let filename = `recent_exam.csv`;
        let csvColumnNames = 'L0_name,L1_name,L2_name,Test count,L2 Creation Date,App Package\n';
        let csvData = csvColumnNames;
        $.each(page_data['exam_data'], function(_, values) {
            csvData += `"${values[0]}","${values[1]}","${values[2]}","${page_data['test_count_data'][values[4]] || 0}","${localDatetimeString(values[3])}","${values[5] != null ? values[5] : 'Unavailable'}"\n` 
        });
        // Check if the element is already in DOM
        if (!document.getElementById("csvHiddenLink")) {
            $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
        }
        var hiddenElement = document.getElementById("csvHiddenLink");
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvData);           // Add the string formated payment data into the href in encoded URI format
        hiddenElement.target = '_blank';
        hiddenElement.download = filename;                                                  // File name
        hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV fil
    });
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . . ');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = formatDate(date);
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    date = formatDate(date);
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
    }
}

function formatDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    return (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
}
