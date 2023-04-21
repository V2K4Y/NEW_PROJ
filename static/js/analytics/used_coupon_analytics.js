"use strict"
window.onload = getAllUserCoupons();

function getAllUserCoupons(){                              //Function to get all coupons in select options
    let url = `/analytics/used_coupons?action=get_coupon`;
    $.getJSON(url, function(resp){
        let coupons = resp.result.data
        $(document).ready(function(){
            let selectItem = $("#select_option");
            // Iterate over object and add options to select
            $.each(coupons, function(index, coupon_code){
                $("<option/>", {
                    value: index,
                    text: coupon_code
                }).appendTo(selectItem);
            });
        });
    });
}

function getCouponUsedUsers(page_no=null){
    let coupon_code = $("#select_option :selected").text(); //get selected coupon from the options
    if (!page_no) {
        $('#user_details').html('').parent().hide();
        $('#pagination_footer').html('').parent().hide();
    }
    let current_page_no = page_no || 1;
    let url = `/analytics/used_coupons?action=get_data&coupon_code=${coupon_code}&page=${current_page_no}`;
    $.get(url).done(function(response) {
        if (response.status) {
            let html_table = "", html_footer = "";
            let json_data = response.result.data;
            if (json_data.total_count > 0) {
                html_table = generateTableHTML(json_data.paged_result, current_page_no);
                // Update pagination numbers with correct URLs
                let no_of_pages = Math.ceil(json_data.total_count / 50);
                if(no_of_pages > 1) {
                    // Show Pagination only if "no_of_pages" is more than 1
                    let pages_with_pagination = getPaginationArrayWithDots(current_page_no, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            html_footer += `<span class="page-link dot-pagination">${data}</span>`;
                        } else {
                            html_footer += `
                                <button onclick="getCouponUsedUsers(${data})"class="page-item ${(current_page_no == data || (!current_page_no && data == 1)) ? 'active' : ''}">
                                    <span class="page-link">${data}</span>
                                </button>`;
                        }
                    });
                    html_footer = `
                        <div aria-label="..." style="text-align:center;">
                            <div class="pagination flex-wrap">
                                ${html_footer}
                            </div>
                        </div>
                        <br />`;
                }
            }
            else {
                html_table = '<b class="text-danger">Data Not Found</b>';
            }
            $('#user_details').html(html_table).parent().fadeIn();
            $("#pagination_footer").html(html_footer).parent().fadeIn();
        }
    }).fail(function(error){
        console.log(error);
    })
}

function generateTableHTML(json_data, page_no) {
    let html = '';
    $.each(json_data, function(index, data){
        html += `
            <tr>
                <td>${index + 1 + (page_no - 1) * 50}</td>
                <td>${data[0]}</td>
                <td>${data[1]}</td>
                <td>${localDatetimeString(data[2])}</td>
            </tr>`;
    });
    html = `
        <table border="1" align="center">
            <thead>
                <tr>
                    <th>#</th>
                    <th>User Name</th>
                    <th>Amount</th>
                    <th>Date</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;
    return html;
}


//######## UTILITY FUNCTIONS #################################

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    let diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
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

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}

function localDatetimeString(date) {
    date = getStandardDate(date);
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return new Date(date).toLocaleDateString("en-US", options);
}

//############################################################