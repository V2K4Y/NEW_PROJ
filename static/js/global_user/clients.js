"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;

let VIDEO_COURSE_PACK_TYPE = null;
let EBOOK_COURSE_PACK_TYPE = null;
let LIVE_CLASS_COURSE_PACK_TYPE = null;
let ERP_SCHOOL_FEES_PACK_TYPE = null;

var GRAPH = {                                       // Store Instance of Transaction and Activation Key Usage Graph.
    'tab_payment_transactions': null,
    'tab_coupon_usage': null,
};
let PURCHASABLE_COUPON_GROUP_DETAILS = {};              // Details include 'various exams covered', 'validity', 'level_applicable'
let ORGANIZATION_SALES_REPRESENTATIVE = [];             // This DS will be used when the client details popup is opened, and a sales resentative will need to be allotted
let ORGANIZATION_CUSTOMER_SUCCESS_REPRESENTATIVE = [];  // This DS will be used when the client details popup is opened, and a sales resentative will need to be allotted

window.onload = init;

function init() {
    initializeDateRangePicker();
    initializePurchasableCouponGroupsDetails();             // This will update the global variable "PURCHASABLE_COUPON_GROUP_DETAILS" that will later show the exams covered
    updateGlobalVariableSalesRepresentatives();             // This will update the global variable for BDA or Sales Representatives
    updateGlobalVariableCustomerSuccessRepresentatives();   // This will update the global variable for Customer Success Reprsentatives
    getClientsDetails();
    $('[data-toggle="tooltip"]').tooltip();
}

function getClientsDetails(page_id = 1) {
    function generateTableHTML(api_response) {
        let html = "",
            clients_meta_reformed = {},
            client_deal_and_pending_amounts = JSON.parse(api_response['client_deal_and_pending_amounts']);
        $.each(api_response['clients_meta'], function(idx, node) {
            if(!(node[0] in clients_meta_reformed)) {
                clients_meta_reformed[node[0]] = {};
            }
            clients_meta_reformed[node[0]][node[1]] = node[2];
        });
        let html_runtime_revenue_sharing = `
            <button class="btn btn-link py-0" type="button" data-toggle="tooltip" data-placement="top" data-original-title="Runtime revenue settlement is enabled for this client">
                <i class="font-weight-bold nav-icon icon-energy"></i>
            </button>`;
        $.each(api_response['clients'], function(idx, node){
            let date = getStandardDate(node[1]);
            let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
            html += `
                <tr>
                    <td>
                        <div class="avatar">
                            <img class="img-avatar" src="https://testseries.edugorilla.com/${clients_meta_reformed[node[0]].logo_header}" onerror="this.src='https://testseries.edugorilla.com/static/images/user_profile.png'">
                        </div>
                    </td>
                    <td>
                        ${clients_meta_reformed[node[0]].name_brand}
                        ${clients_meta_reformed[node[0]].ft_allow_runtime_revenue_sharing ? html_runtime_revenue_sharing:''}
                        ${
                            client_deal_and_pending_amounts[node[0]] && client_deal_and_pending_amounts[node[0]][0] !== null
                            ? `<div class="small text text-muted"> Deal Amount: <span class="text-primary"> ₹${(client_deal_and_pending_amounts[node[0]][0]).toLocaleString('en-IN')} </span>
                                ${
                                    client_deal_and_pending_amounts[node[0]][1] !== null && (client_deal_and_pending_amounts[node[0]][0] - client_deal_and_pending_amounts[node[0]][1]) > 0
                                    ? `| Pending Amount: <span class="text-danger"> ₹${(client_deal_and_pending_amounts[node[0]][0] - client_deal_and_pending_amounts[node[0]][1]).toLocaleString('en-IN')} </span>`
                                    : ''
                                } </div>`
                            : ''
                        }
                    </td>
                    <td>
                        <div>${node[1] !== "None" ? showFormattedDate(node[1]) : "Fill the live class details for the client."}</div>
                        <div class="small ${$('#show_live_class_client')[0].checked && difference_ms > 0 ? 'text-danger':'text-muted'}">${node[1] !== "None" ? getTimeDifference(node[1]) : ""}</div>
                    </td>
                    <td>
                        <input type="text" name="client_id" value="${node[0]}" style="display: none">
                        <button class="btn btn-sm btn-primary" type="button" data-toggle="modal" data-target="#clients_detail_modal" onclick="tabDetailsAction(${node[0]}, \`${clients_meta_reformed[node[0]].name_brand}\`, ${clients_meta_reformed[node[0]].ft_allow_runtime_revenue_sharing}, ${node[0] in client_deal_and_pending_amounts ? client_deal_and_pending_amounts[node[0]][0] : null}, ${node[0] in client_deal_and_pending_amounts ? client_deal_and_pending_amounts[node[0]][1] : null});">
                        <i class="fa fa-dot-circle-o"></i> Details</button>
                    </td>
                </tr>`;
        });
        html = `
            <table class="table table-responsive-sm table-hover table-outline mb-0 text-center">
                <thead class="thead-light">
                    <tr>
                        <th><i class="icon-people"></i></th>
                        <th>User</th>
                        <th>${$('#show_live_class_client')[0].checked ? 'Live Class Expiry Date':'Joined Date'}</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        return html;
    }

    var url = `/api/v1/global_user/ajax_clients?action=all_clients_list`;
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    $.get(url, request_ds, function(resp) {
        var json_data = resp.result.data;
        var html_table = "", html_footer = "";
        VIDEO_COURSE_PACK_TYPE = json_data.video_course_pack_type;
        EBOOK_COURSE_PACK_TYPE = json_data.ebook_course_pack_type;
        LIVE_CLASS_COURSE_PACK_TYPE = json_data.live_class_course_pack_type;
        ERP_SCHOOL_FEES_PACK_TYPE = json_data.erp_school_fees_pack_type;
        if(json_data['count']) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data, page_id);
            // Update pagination numbers with correct URLs
            var no_of_pages = Math.ceil(json_data['count'] / 50);
            if(no_of_pages > 1) {
                var pages_with_pagination = pagination(page_id, no_of_pages);
                $.each(pages_with_pagination, function(_, data){
                    if(isNaN(data)) {
                        html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                    } else {
                        html_footer += `
                            <li onclick="getClientsDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                <a class="page-link">${data}</a>
                            </li>`;
                    }
                });
                html_footer = `
                    <nav aria-label="..." style="float:right;">
                        <ul class="pagination flex-wrap">
                            ${html_footer}
                        </ul>
                    </nav>`;
            }
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Students</div>
                </div>`;
        }
        $("#client_table").html(html_table);
        $('#client_table').parent().parent().find('.card-footer').html(html_footer);
        $("#client_table").parent().parent().fadeIn();
        // We have added some occasional tooltips to show features like "ft_allow_runtime_revenue_sharing". Below line is to enable tooltips for them.
        $('[data-toggle="tooltip"]').tooltip(); 
    });
}


// ########################## Primary Tabs' Action Functions ##########################################

function tabDetailsAction(client_id, client_name, ft_allow_runtime_revenue_sharing, client_deal_amount=null, client_received_amount=null) {
    // Hide/show optional tabs based on client enabled features
    if(ft_allow_runtime_revenue_sharing) {
        $('#nav_item_aggregated_revenue_sharing_menu').show();
    } else {
        $('#nav_item_aggregated_revenue_sharing_menu').hide();
    }

    // Show the client deal amount and pending amount
    let client_deal_amount_elem = $('#client_deal_amount'),
        client_pending_amount_elem = $('#client_pending_amount');
    if (client_deal_amount !== null) {
        client_deal_amount_elem.find('span').html((client_deal_amount).toLocaleString('en-IN'))
        client_deal_amount_elem.show();
        if (client_received_amount !== null && (client_deal_amount - client_received_amount) > 0) {
            client_pending_amount_elem.find('span').html((client_deal_amount - client_received_amount).toLocaleString('en-IN'));
            client_pending_amount_elem.show();
        } else {
            client_pending_amount_elem.hide();
        }
    } else {
        client_deal_amount_elem.hide();
        client_pending_amount_elem.hide();
    }

    // ###################################################
    // Make sure to reset to old state
    // Details Tab Reset (below can happen when user exits the modal without saving)
    $('#owner_details_submit_button').fadeOut();
    $('#enable_coupon_affiliate_dashboard').prop('checked', false);
    $('#coupon_affiliate_dashboard_submit_button').hide();
    $('#owner_details_edit_icon').fadeTo(400,1).tooltip('enable');
    if (!$('#enable_coupon_affiliate_dashboard').length) {
        $('#coupon_affiliate_dashboard_edit_icon').fadeTo(400,1).tooltip('enable');
    } else {
        $('#coupon_affiliate_dashboard').hide();
    }
    $('#bank_account_details_submit_button').fadeOut();
    $('#bank_account_details_edit_icon').fadeTo(400,1).tooltip('enable');
    // Activation Key Allotted Tab Reset
    $('#tab_allotted_coupon_group_details').html('');
    // Activation Key Group Prices Reset
    $('#tab_coupon_group_prices').html('');
    $('#coupon_group_price_submit_button').fadeOut();
    $('#coupon_group_price_edit_icon').fadeTo(400,1).tooltip('enable');
    // Transaction Graph Reset
    if (GRAPH['tab_payment_transactions'] != null) {
        // Old graph should be removed on modal load to prevent user from seeing the old graph when it is clicked
        GRAPH['tab_payment_transactions'].destroy();
    }
    if (GRAPH['tab_coupon_usage'] != null) {
        // Old graph should be removed on modal load to prevent user from seeing the old graph when it is clicked
        GRAPH['tab_coupon_usage'].destroy();
    }
    // Revenue relationship Tab
    $('#tab_client_revenue_relationship').html('');
    $('#tab_client_revenue_settlement_transactions').html('');
    // ###################################################

    // For all the aggregated menus reset to first tab, otherwise old menu will be, and the triggered onClick function's data wouldn't be shown
    let aggregated_menu_ids = ['#tab_aggregated_revenue_sharing_menu', '#tab_aggregated_coupons_menu'];
    $.each(aggregated_menu_ids, function(_, node_id) {
        // Click on the first tab
        $(node_id).find('.nav-tabs').find('.nav-link')[0].click()
    });

    // Show modal
    $('#clients_detail_modal_label').html(client_name);
    $("#primary_tablist li:first-child a").tab('show');
    // Get client id
    $('#tab_deatils').find(`input[name="client_id"]`).val(client_id)
    // Update remainig details
    let url = `/api/v1/global_user/ajax_clients?action=client_detail&client_id=${client_id}`;
    $.getJSON(url, function(resp) {
        function genFormHTML(fontawesome_class, form_name, form_key_name, form_key_value="", form_type="text", textarea=false, select_input=false, form_type_number_steps=1) {
            // This is areally awesome function
            let html_input = `<div class="col-md-9"><input class="form-control" type="${form_type}" name="${form_key_name}" value="${form_key_value}" ${form_type == 'number' ? 'step="' + String(form_type_number_steps) + '"':''} ${form_key_name === "fqdn" ? 'readonly' :'disabled'}></div>`;
            let html_textarea = `<div class="col-md-9"><textarea class="form-control" id="client_id" name="${form_key_name}" disabled>${form_key_value}</textarea></div>`;
            let html_select_input = '';
            if(select_input) {
                if(['assigned_sales_representative', 'assigned_customer_success_representative'].includes(form_key_name)) {
                    let representative_exists = false;
                    (form_key_name === 'assigned_sales_representative' ? ORGANIZATION_SALES_REPRESENTATIVE : ORGANIZATION_CUSTOMER_SUCCESS_REPRESENTATIVE).map(node => {
                        if(node[0] == form_key_value) {
                            representative_exists = true;
                        }
                        html_select_input += `<option value='${node[0]}' ${node[0] == form_key_value ? 'selected':''}>${node[1]}</option>`;
                    });
                    if(!representative_exists) {
                        // We need to keep the disable selected option at the top otherwise the required attribute doesn't works
                        html_select_input = `<option value='' selected disabled>-- No representative assigned --</option>` + html_select_input;
                    }
                    html_select_input = `<div class="col-md-9"><select class="form-control" name="${form_key_name}" required disabled>${html_select_input}</select></div>`;
                } else {
                    msg = "Invalid 'form_key_name' when 'select_input' is true"
                    alert(msg);
                    throw msg;
                }
            }
            let html_body = '';
            if(fontawesome_class) {
                html_body = `<i class="fa fa-${fontawesome_class} fa-lg"></i><div class="small text-muted">${form_name}</div>`;
            } else {
                html_body = `<div><b>${form_name}</b></div>`;
            }
            let html = `
                <div class="form-group row">
                    <label class="col-md-3 text-center">${html_body}</label>
                    ${textarea ? html_textarea : (select_input ? html_select_input : html_input)}
                </div>`;
            return html;
        }

        let json_data = resp.result.data;
        let currency_symbol = json_data.payment_method.currency ? json_data.payment_method.currency : '₹';
        let payment_method_label = json_data.payment_method['stripe'] || currency_symbol !== '₹' ? 'Stripe Account ID' : 'Razorpay Client ID';
        // Update DOM to add is_international_client key to check IFSC code update.
        if (json_data.payment_method.currency) {
            $('#bank_account_details').data("is_international_client", true);
        } else {
            $('#bank_account_details').removeData("is_international_client");
        }
        // show enable _t+2_button only when bank details are field 
        if(json_data['bank_ac_holder_name'] && json_data['bank_ac_no'] && json_data['bank_ifsc'] && json_data['bank_name'] && !ft_allow_runtime_revenue_sharing) {
            let html_lable = `<span style="align : center;">${client_name}</span><button class="btn btn-sm btn-primary" data-dismiss="modal" aria-label="Close" onclick="enableTPlus2(\`${client_name}\`, '${client_id}','${payment_method_label}','${currency_symbol}');" style="margin-left: 20px;">Enable T+2</button>`;
            $('#clients_detail_modal_label').html(html_lable);
        }
        if(ft_allow_runtime_revenue_sharing) {
            let html_lable = `<span style="align : center;">${client_name}</span><button class="btn btn-sm btn-primary" data-dismiss="modal" aria-label="Close" onclick="disableTPlus2('${client_id}');" style="margin-left: 20px;">Deactivate T+2</button>`;
            $('#clients_detail_modal_label').html(html_lable);
        }

        let website_details_html = "", owner_details_html = "", account_details_html = "", sales_representative_details_html = "", customer_success_representative_details_html = "", client_onboarding_transactions_html = "", customer_live_class_html = "", coupon_affiliate_dashboard = "", customer_youtube_live_stream_html = "", enable_DIY_kit_html = "", certificate_generation_form_htm = "", chatgpt_form_htm = "";
        /* Website Details */
        website_details_html += genFormHTML("bookmark", "Brand Name", "name_brand", json_data['name_brand']);
        website_details_html += genFormHTML("phone", "Contact Number", "contact_no", json_data['contact_no']);
        website_details_html += genFormHTML("envelope", "Email", "contact_email", json_data['contact_email']);
        website_details_html += genFormHTML("globe", "Website", "fqdn", json_data['fqdn']);
        /* Owner Details */
        // The name of form keys used below are also used at submit to pick up data.
        // If you make any change here, make sure they are reflected there as well.
        let owner_details = JSON.parse(json_data['json_owner_details']);
        owner_details_html += genFormHTML("id-badge", "Lead Squared Customer ID", "leadsquared_customer_id", json_data['leadsquared_customer_id'] ? json_data['leadsquared_customer_id'] : '', 'number');
        owner_details_html += genFormHTML("user", "Name", "owner_name", owner_details['name']);
        owner_details_html += genFormHTML("phone", "Contact Number", "owner_number_0", owner_details['numbers'][0], "tel");
        owner_details_html += genFormHTML("phone", "Alternate Number", "owner_number_1", owner_details['numbers'][1], "tel");
        owner_details_html += genFormHTML("envelope", "Primary Email", "owner_email_0", owner_details['emails'][0], "email");
        owner_details_html += genFormHTML("envelope", "Secondary Email", "owner_email_1", owner_details['emails'][1], "email");
        owner_details_html += genFormHTML("address-card-o", "Address", "owner_address", owner_details['address'], null, true);
        owner_details_html += genFormHTML("birthday-cake", "Birthday", "owner_birthday", owner_details['birthday'], "date");
        /* Account Details */
        account_details_html += genFormHTML(null, "A/c Holder Name", "bank_ac_holder_name", json_data['bank_ac_holder_name']);
        account_details_html += genFormHTML(null, "A/c Number", "bank_ac_no", json_data['bank_ac_no']);
        account_details_html += genFormHTML(null, "IFSC Code", "bank_ifsc", json_data['bank_ifsc']);
        account_details_html += genFormHTML(null, "Bank Name", "bank_name", json_data['bank_name']);
        /* Sales representative details */
        sales_representative_details_html += genFormHTML(null, "Representative", 'assigned_sales_representative', json_data['assigned_sales_representative'], null, false, true);
        /* Customer success representative details */
        customer_success_representative_details_html += genFormHTML(null, "Representative", 'assigned_customer_success_representative', json_data['assigned_customer_success_representative'], null, false, true);

        /* Client Onboarding Transactions */
        client_onboarding_transactions_html += genFormHTML(null, "Onboarding Amount<div class='small text-muted'>Exclusive of GST</div>", 'client_onboard_amount', json_data['client_onboard_amount'], "number", false, false, 0.01);  
        let date_html = `
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Payment Date</b>
                    <div class='small text-muted'>Renewal date will be counted from payment date.</div>
                </label>
                <div class="col-md-9">
                    <input class="form-control" name="payment_date" type="date" onclick="this.showPicker();" max="${new Date().toISOString().split('T')[0]}" disabled required>
                </div>
            </div>
        `;
        
        /* Activation Key affiliate Dashboard */
        coupon_affiliate_dashboard += genFormHTML(null, "Number Of Activation Key Affiliates", 'affiliate_dashboard_count', "", "number", false, false, 1);
        coupon_affiliate_dashboard += genFormHTML(null, "Amount<div class='small text-muted'>Exclusive of GST</div>",'affiliate_dashboard_amount',  "", "number", false, false, 0.01);    
        
        certificate_generation_form_htm += genFormHTML(null, "Feature Amount (₹)<div class='small text-muted'>Exclusive of GST</div>",'ceretificate_generation_feature_amount',  "", "number", false, false, 0.01);
        certificate_generation_form_htm += `
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Payment Date</b>
                </label>
                <div class="col-md-9">
                    <input class="form-control" name="certificate_generation_feature_payment_date" type="date" required>
                </div>
            </div>
        `;

        chatgpt_form_htm += genFormHTML(null, "Feature Amount (₹)<div class='small text-muted'>Exclusive of GST</div>",'chatgpt_amount',  "", "number", false, false, 0.01);
        chatgpt_form_htm += `
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Payment Date</b>
                </label>
                <div class="col-md-9">
                    <input name="chatgpt_date" class="form-control" type="date" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" onfocus="this.showPicker()" required>
                </div>
            </div>
            <div id="chatgpt_submit_button" style="display: none; text-align: center;">
                <button class="btn btn-sm btn-primary mb-2" type="submit">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>
            </div>
            <input type="submit" style="display: none;">
        `;

        if ('live_class_subscription_data' in json_data && json_data['live_class_subscription_data'] != null)  {
            $('#live_class_title div').show();
            if (json_data['current_global_user_id'] === 433) {
                showLiveClassEnableForm();
            }
            $('#customer_live_class label i').remove();
            $('#customer_live_class label b').text('Add License');
            let live_class_subscription_data = json_data['live_class_subscription_data'];
            let today = new Date();
            let renewal_date = new Date(live_class_subscription_data[0][3]); // getting renewal date of last enabled live class licence
            let live_class_days_left = (renewal_date - today) / CONST_DAY;
            $('#customer_live_class_submit_button').hide();
            let rows_html = "";
            live_class_subscription_data.forEach((element) => {
                let max_classes_on_pool_size = JSON.parse(element[0])
                rows_html += `<tr>
                                <td>${Object.keys(max_classes_on_pool_size)[0]}</td>
                                <td>${Object.values(max_classes_on_pool_size)[0]}</td>
                                <td>${element[2]}</td>
                                <td>${element[1]}</td>
                                <td>${element[3]}</td>
                              </tr>`;
            });
            let table_html = `
                <div class="row" id="live_class_subscription_table">
                    <label class="col-md-3 text-center"></label>
                    <div class="col-md-9">
                        <table class="table table-bordered text-center">
                            <thead>
                                <tr>
                                    <th>Max Participants Allowed</th>
                                    <th>Max Allowed Classes</th>
                                    <th>Amount</th>
                                    <th>Payment Date</th>
                                    <th>Renewal Date</th>
                                </tr>
                            </thead>
                            <tbody>
                            ${rows_html}
                            <tbody>
                        </table>
                    </div>
                </div>`;
            if (!$('#live_class_subscription_table').length) {
                $('#live_class_form').after(table_html);
            }
            if ('youtube_live_stream_subscription_data' in json_data) {
                $('#youtube_live_stream_title div').show();
                let youtube_live_stream_subscription_data = json_data['youtube_live_stream_subscription_data'];
                let payment_date_html = `
                    <div class="form-group row">
                        <label class="col-md-3 text-center">
                            <b>Payment Date</b>
                        </label>
                        <div class="col-md-9">
                            <input class="form-control" name="youtube_live_stream_payment_date" type="date" max="${new Date().toISOString().split('T')[0]}" disabled required>
                        </div>
                    </div>
                `;
                $('#customer_youtube_live_stream').find('input').prop('disable', true);
                customer_youtube_live_stream_html += genFormHTML(null, "Feature Amount (₹)<div class='small text-muted'>Exclusive of GST</div>", 'youtube_live_stream_amount', youtube_live_stream_subscription_data[1], "number");
                customer_youtube_live_stream_html += payment_date_html
                $('#customer_youtube_live_stream').html(customer_youtube_live_stream_html);
                if (youtube_live_stream_subscription_data.length > 2) {
                    $('#customer_youtube_live_stream input[name="youtube_live_stream_payment_date"]').val(youtube_live_stream_subscription_data[2]);
                }
                $('#youtube_live_stream_title, #youtube_live_stream_form').show();
            } else if (!live_class_days_left || live_class_days_left >= 0) {
                if (json_data['current_global_user_id'] === 433) {
                    let youtube_live_stream_enable_input_html = `
                        <hr>
                        <div class="form-group row align-items-center">
                            <label class="col-md-3 text-center">
                                <i class="fa fa-youtube-play"></i>
                                <b class="d-block">YouTube Live Stream</b>
                            </label>
                            <div class="col-md-9">
                                <input id="enable_youtube_live_stream" type="checkbox" onclick="openYouTubeLiveStreamOption()">
                            </div>
                        </div>
                    `;
                    $('#customer_youtube_live_stream').html(youtube_live_stream_enable_input_html);
                }
                $('#youtube_live_stream_title, #youtube_live_stream_form').show();
            } else {
                $('#youtube_live_stream_title, #youtube_live_stream_form').hide();
            }
        } else {
            $('#customer_live_class_edit_icon, #live_class_renew_button, #customer_live_class_submit_button, #youtube_live_stream_title, #youtube_live_stream_form').hide();
            $('#live_class_title div').hide();
            if (json_data['current_global_user_id'] === 433) {
                showLiveClassEnableForm();
            }
        }

        if ('video_course_subscription_data' in json_data) {
            let video_course_subscription_data = json_data['video_course_subscription_data'];
            let customer_video_course_html = "";
            customer_video_course_html += genFormHTML(null, "Feature Amount (₹)<div class='small text-muted'>Exclusive of GST</div>", 'video_course_feature_amount', video_course_subscription_data[1], "number");
            customer_video_course_html += genFormHTML(null, "Payment Date", 'video_course_payment_date', video_course_subscription_data[2], "date");
            if (json_data['current_global_user_id'] === 433) {
                customer_video_course_html += `
                    <div class="row">
                        <div class="col-md-3 text-center">
                            <b>
                                Duplicate Video Courses
                                <div class="small text-muted">Update EduGorilla duplicated video courses</div>
                            </b>
                        </div>
                        <div class="col-md-9 d-flex justify-content-between" id="update_duplicated_video_courses">
                            <input type="checkbox" onchange="toggleDulicateVideoCourseFeature(this)" ${video_course_subscription_data[0] ? 'checked' : ''}>
                            <div><button class="btn btn-primary open_duplicate_video_course_modal" onclick="openSelectDuplicatedCoursesModal();" type="button" ${video_course_subscription_data[0] ? '' : 'style="display: none;"'}><i class="nav-icon fa fa-edit"></i> Edit Duplicate Courses Selection</button></div>
                            <div id="toggle_duplicate_video_courses" style="display: none;">
                                <button class="btn btn-primary" onclick="saveToggleDulicateVideoCourseFeatureChanges(this);" type="button"><i class="fa fa-dot-circle-o"></i> Save</button>
                            </div>
                        </div>
                    </div>`;
            }
            $('#customer_video_course').html(customer_video_course_html);
            $('#enable_video_course_section').show();
        } else {
            if (json_data['current_global_user_id'] === 433) {
                let video_course_enable_input_html = `
                    <div class="form-group row">
                        <label class="col-md-3 text-center">
                            <i class="nav-icon fa fa-video-camera"></i>
                            <b class="d-block">Enable Video Course</b>
                        </label>
                        <div class="col-md-9">
                            <input id="enable_video_courses" type="checkbox" onchange="openVideoCourseOptions()">
                            <div class="text-muted small" style="vertical-align: top;"><b>Note:</b> The option to duplicate video courses will be visible after enabling the video course feature.</div>
                        </div>
                    </div>
                `;
                $('#customer_video_course').html(video_course_enable_input_html);
                $('#enable_video_course_section').hide();
            }
        }

        if ('e_library_subscription_data' in json_data) {
            let e_library_subscription_data = json_data['e_library_subscription_data'];
            let customer_e_library_html = "";
            customer_e_library_html += genFormHTML(null, "Feature Amount (₹)<div class='small text-muted'>Exclusive of GST</div>", 'e_library_feature_amount', e_library_subscription_data[1], "number");
            customer_e_library_html += genFormHTML(null, "Payment Date", 'e_library_payment_date', e_library_subscription_data[2], "date");
            if (json_data['current_global_user_id'] === 433) {
                customer_e_library_html += `
                    <div class="row">
                        <div class="col-md-3 text-center">
                            <b>
                                Duplicate E-Libraries
                                <div class="small text-muted">Update EduGorilla duplicated E-Libraries</div>
                            </b>
                        </div>
                        <div class="col-md-9 d-flex justify-content-between" id="update_duplicated_e_libraries">
                            <input type="checkbox" onchange="toggleDulicateELibrariesFeature(this)" ${e_library_subscription_data[0] ? 'checked' : ''}>
                            <div><button class="btn btn-primary open_duplicate_e_library_modal" onclick="openSelectDuplicatedCoursesModal('e_library');" type="button" ${e_library_subscription_data[0] ? '' : 'style="display: none;"'}><i class="nav-icon fa fa-edit"></i> Edit Duplicate Courses Selection</button></div>
                            <div id="toggle_duplicate_e_libraries" style="display: none;">
                                <button class="btn btn-primary" onclick="saveToggleDulicateELibraryFeatureChanges(this);" type="button"><i class="fa fa-dot-circle-o"></i> Save</button>
                            </div>
                        </div>
                    </div>`;
            }
            $('#customer_e_library').html(customer_e_library_html);
            $('#enable_e_library_section').show();
        } else {
            if (json_data['current_global_user_id'] === 433) {
                let e_library_enable_input_html = `
                    <div class="form-group row">
                        <label class="col-md-3 text-center">
                            <i class="nav-icon fa fa-book"></i>
                            <b class="d-block">Enable E-Library</b>
                        </label>
                        <div class="col-md-9">
                            <input id="enable_e_library" type="checkbox" onchange="openELibraryOptions()">
                            <div class="text-muted small" style="vertical-align: top;"><b>Note:</b> The option to duplicate E-Libraries will be visible after enabling the E-Library feature.</div>
                        </div>
                    </div>
                `;
                $('#customer_e_library').html(e_library_enable_input_html);
                $('#enable_e_library_section').hide();
            }
        }

        if ($('#home_page_customozation').length) {
            $('#home_page_customozation').empty();
        }
        if ('ui_customization_data' in json_data) {
            $('#enable_new_ui_preview div').show();
            $('#enable_customization_btn').prop('checked', true).prop('disabled', true).show();
            createTemplatePreviewUI(json_data);
        } else {
            if (json_data['current_global_user_id'] === 433) {
                let enable_ui_preview_html = `
                    <div class="form-group row align-items-center">
                        <label class="col-md-3 text-center">
                            <svg fill="#000000" style="width: 15px;" version="1.1" id="Layer_1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512.002 512.002" xml:space="preserve" stroke="#000000"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <g> <g> <path d="M319.263,228.54l-35.661-35.662c-11.635-1.228-23.7,2.588-32.617,11.504c-22.81,22.81-10.871,40.363-39.5,79.443 c0,0,75.415-1.809,96.275-22.667C316.678,252.241,320.49,240.175,319.263,228.54z"></path> </g> </g> <g> <g> <path d="M509.907,2.094C491.6-16.214,369.982,90.06,315.06,144.982c0,0-6.567,8.321-13.69,18.443l47.201,47.202 c10.121-7.125,18.441-13.694,18.441-13.694C421.934,142.011,528.214,20.401,509.907,2.094z"></path> </g> </g> <g> <g> <path d="M462.548,221.286c-14.632-12.683-28.929-22.507-42.49-31.338c-11.018,11.822-21.114,22.276-29.434,30.595l-1.384,1.383 l-1.535,1.212c-0.372,0.294-9.223,7.271-20.019,14.867c-6.448,4.537-11.895,8.106-16.541,10.938 c-2.992,13.393-9.739,25.79-19.773,35.826c-14.267,14.267-38.054,23.355-74.859,28.602c-23.141,3.299-43.378,3.815-44.227,3.837 l-25.501,0.611c1.372,1.048,2.697,2.19,3.951,3.445c15.293,15.293,15.293,40.087,0,55.381c-15.293,15.293-40.087,15.293-55.381,0 s-15.293-40.087,0-55.381c4.067-4.067,8.81-7.041,13.863-8.945l35.33-48.226c11.021-15.045,13.759-24.687,16.929-35.852 c3.811-13.422,8.554-30.127,25.896-47.469c9.919-9.919,22.183-16.654,35.543-19.689c2.842-4.679,6.432-10.17,11.005-16.674 c7.619-10.839,14.632-19.74,14.927-20.113l1.214-1.538l1.386-1.386c8.125-8.125,18.616-18.254,30.606-29.422 c-8.831-13.564-18.656-27.862-31.34-42.495C236.59-12.987,141.397-16.863,82.449,41.049c-0.787,0.774-1.571,1.552-2.351,2.336 c-107.028,107.664-106.76,280.586,0.587,387.932s280.269,107.615,387.932,0.587c0.785-0.78,1.564-1.564,2.336-2.351 C528.864,370.604,524.99,275.411,462.548,221.286z M169.917,69.906c18.313-11.507,42.486-5.989,53.993,12.324 s5.989,42.486-12.324,53.993c-18.313,11.507-42.486,5.989-53.993-12.324S151.605,81.411,169.917,69.906z M113.306,258.252 c-21.492-2.422-36.951-21.807-34.529-43.299s21.807-36.951,43.298-34.529c21.492,2.422,36.951,21.807,34.529,43.299 C154.184,245.213,134.798,260.674,113.306,258.252z M297.047,433.223c-21.492,2.422-40.877-13.038-43.299-34.529 c-2.422-21.492,13.038-40.877,34.529-43.299c21.492-2.422,40.877,13.038,43.298,34.529 C333.998,411.416,318.539,430.802,297.047,433.223z M442.096,342.084c-11.507,18.313-35.68,23.83-53.993,12.324 c-18.313-11.507-23.83-35.68-12.324-53.993c11.507-18.313,35.68-23.83,53.993-12.324 C448.085,299.598,453.603,323.771,442.096,342.084z"></path> </g> </g> </g></svg>
                            <b class="d-block">Enable Advance Themes</b>
                        </label>
                        <div class="col-md-9">
                            <input id="enable_ui_preview_btn" type="checkbox" onclick="showHideUIPrivewForm()">
                        </div>
                    </div>`;
                $('#home_page_customozation').append(enable_ui_preview_html);
                createTemplatePreviewUI();
            }
            
        }

        if ('diy_kit_data' in json_data) {
            let diy_kit_html = `
                <div class="form-group row">
                    <label class="col-md-3 text-center"><div><b>Feature Amount (₹)</b></div></label>
                    <div class="col-md-9"><input class="form-control" type="number" name="DIY_kit_amount" value="${json_data.diy_kit_data[0]}" step="1" required="" min="1" disabled></div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 text-center"><div><b>Payment Date</b></div></label>
                    <div class="col-md-9"><input class="form-control" value="${json_data.diy_kit_data[1]}" name="payment_date" type="date" onclick="this.showPicker();" max="${new Date().toISOString().split('T')[0]}" disabled required></div>
                </div>
            `;
            $('#diy_kit').html(diy_kit_html)
            $('#enable_diy_kit div').show();
        } else {
            if (json_data['current_global_user_id'] === 433) {
                let diy_kit_html = `
                    <div class="form-group row align-items-center">
                        <label class="col-md-3 text-center">
                            <i class="nav-icon fa fa-pencil"></i>
                            <b class="d-block">Ultimate Marketing Kit</b>
                        </label>
                        <div class="col-md-9">
                            <input id="enable_DIY_kit_btn" type="checkbox" onclick="openDIYKitoptions(this)">
                        </div>
                    </div>
                `;
                $('#diy_kit').html(diy_kit_html);
                $('#enable_diy_kit div').hide();
            }
        }
        if ('ft_allow_erp' in json_data) {
            var erp_button =`<input id="erp_feature_btn" type="checkbox" checked onclick="erpFeatureDisable(this)">`
            let erp_feature_html = `
            <div class="form-group row align-items-center">
            <label class="col-md-3 text-center">
            <svg style="height: 15px; margin-right: 5px;" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M9.5 14.5H9C9 14.6894 9.107 14.8625 9.27639 14.9472C9.44579 15.0319 9.64849 15.0136 9.8 14.9L9.5 14.5ZM11.5 13L11.8 12.6C11.6222 12.4667 11.3778 12.4667 11.2 12.6L11.5 13ZM13.5 14.5L13.2 14.9C13.3515 15.0136 13.5542 15.0319 13.7236 14.9472C13.893 14.8625 14 14.6894 14 14.5H13.5ZM11.5 11C10.1193 11 9 9.88071 9 8.5H8C8 10.433 9.567 12 11.5 12V11ZM14 8.5C14 9.88071 12.8807 11 11.5 11V12C13.433 12 15 10.433 15 8.5H14ZM11.5 6C12.8807 6 14 7.11929 14 8.5H15C15 6.567 13.433 5 11.5 5V6ZM11.5 5C9.567 5 8 6.567 8 8.5H9C9 7.11929 10.1193 6 11.5 6V5ZM9 10.5V14.5H10V10.5H9ZM9.8 14.9L11.8 13.4L11.2 12.6L9.2 14.1L9.8 14.9ZM11.2 13.4L13.2 14.9L13.8 14.1L11.8 12.6L11.2 13.4ZM14 14.5V10.5H13V14.5H14ZM15 5V1.5H14V5H15ZM13.5 0H1.5V1H13.5V0ZM0 1.5V13.5H1V1.5H0ZM1.5 15H8V14H1.5V15ZM0 13.5C0 14.3284 0.671573 15 1.5 15V14C1.22386 14 1 13.7761 1 13.5H0ZM1.5 0C0.671574 0 0 0.671573 0 1.5H1C1 1.22386 1.22386 1 1.5 1V0ZM15 1.5C15 0.671573 14.3284 0 13.5 0V1C13.7761 1 14 1.22386 14 1.5H15ZM3 5H8V4H3V5ZM3 8H6V7H3V8Z" fill="#000000"/>
            </svg>
            <b class="d-block">ERP</b>
            </label>
            <div class="col-md-9">
            ${erp_button}
            </div>
            </div>`;
            $('#erp_section').html(erp_feature_html);
            $('#erp_section').show()
            $('#erp_hr').show()
        }
        else{
            $('#erp_section').hide()
            $('#erp_hr').hide()
        }
            
        $('#website_details').html(website_details_html);
        $('#owner_details').html(owner_details_html);
        $('#bank_account_details').html(account_details_html);
        $('#sales_representative_details').html(sales_representative_details_html);
        $('#customer_success_representative_details').html(customer_success_representative_details_html);
        $('#client_onboarding_transactions').html(client_onboarding_transactions_html);
        $('#certificate_generation').html(certificate_generation_form_htm);
        if('certificate_payment_data' in json_data) {
            $('[name="ceretificate_generation_feature_amount"]').val(json_data['certificate_payment_data']['payment_amount']);
            $('[name="certificate_generation_feature_payment_date"]').val(json_data['certificate_payment_data']['payment_date']);
            $('[name="ceretificate_generation_feature_amount"], [name="certificate_generation_feature_payment_date"]').prop('disabled', true);
            $('[name="ceretificate_generation_feature_amount"], [name="certificate_generation_feature_payment_date"]').parent().parent().show();
            $('#certificate_generation_form, #enable_certificate_generation div').show();
            $('#disablecertificate').remove();
            $('#certificate_generation_form_submit_button').hide();
            if (json_data['current_global_user_id'] === 433) {
                $("#certificate_generation_form").after(`<div class="text-center"><button class="btn btn-danger" id="disablecertificate" onclick="disableCertificateFeature(this)">Disable</button></div>`)
            }
        } else {
            if (!$('#enable_certificate_generation_btn').length && json_data['current_global_user_id'] === 433) {
                let enable_certificate_generation_html = `
                    <div class="form-group row align-items-center">
                        <label class="col-md-3 text-center">
                        <svg style="height: 15px;" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <path d="M9.5 14.5H9C9 14.6894 9.107 14.8625 9.27639 14.9472C9.44579 15.0319 9.64849 15.0136 9.8 14.9L9.5 14.5ZM11.5 13L11.8 12.6C11.6222 12.4667 11.3778 12.4667 11.2 12.6L11.5 13ZM13.5 14.5L13.2 14.9C13.3515 15.0136 13.5542 15.0319 13.7236 14.9472C13.893 14.8625 14 14.6894 14 14.5H13.5ZM11.5 11C10.1193 11 9 9.88071 9 8.5H8C8 10.433 9.567 12 11.5 12V11ZM14 8.5C14 9.88071 12.8807 11 11.5 11V12C13.433 12 15 10.433 15 8.5H14ZM11.5 6C12.8807 6 14 7.11929 14 8.5H15C15 6.567 13.433 5 11.5 5V6ZM11.5 5C9.567 5 8 6.567 8 8.5H9C9 7.11929 10.1193 6 11.5 6V5ZM9 10.5V14.5H10V10.5H9ZM9.8 14.9L11.8 13.4L11.2 12.6L9.2 14.1L9.8 14.9ZM11.2 13.4L13.2 14.9L13.8 14.1L11.8 12.6L11.2 13.4ZM14 14.5V10.5H13V14.5H14ZM15 5V1.5H14V5H15ZM13.5 0H1.5V1H13.5V0ZM0 1.5V13.5H1V1.5H0ZM1.5 15H8V14H1.5V15ZM0 13.5C0 14.3284 0.671573 15 1.5 15V14C1.22386 14 1 13.7761 1 13.5H0ZM1.5 0C0.671574 0 0 0.671573 0 1.5H1C1 1.22386 1.22386 1 1.5 1V0ZM15 1.5C15 0.671573 14.3284 0 13.5 0V1C13.7761 1 14 1.22386 14 1.5H15ZM3 5H8V4H3V5ZM3 8H6V7H3V8Z" fill="#000000"></path> </g></svg>
                        <b class="d-block">Certificate Generation Feature</b>
                        </label>
                        <div class="col-md-9">
                            <input id="enable_certificate_generation_btn" type="checkbox" onclick="enableCertificateGeneration()">
                        </div>
                    </div>
                `;
                $('#certificate_generation').prepend(enable_certificate_generation_html);
                $('#disablecertificate').remove();
                $('#certificate_generation_form_submit_button').hide();
            }
            $('#certificate_generation_form').show();
            $('[name="certificate_generation_feature_payment_date"]').attr('onclick', 'this.showPicker()');
            $('[name="ceretificate_generation_feature_amount"]').prop({'disabled' : false, 'required' : true});
            $('[name="ceretificate_generation_feature_amount"]').attr('min', '1');
            $('[name="ceretificate_generation_feature_amount"], [name="certificate_generation_feature_payment_date"]').parent().parent().hide();
            $('#enable_certificate_generation div').hide();

        }
        $('#chatgpt_form').html(chatgpt_form_htm);
        if('chatgpt_payment_data' in json_data) {
            $('#disablechatgpt').remove();
            $('#enable_chatgpt_generation div').show();
            $('#chatgptinfo').show();
            $('[name="chatgpt_amount"]').val(json_data['chatgpt_payment_data']['payment_amount']);
            $('[name="chatgpt_date"]').val(json_data['chatgpt_payment_data']['payment_date']);
            $('[name="chatgpt_amount"], [name="chatgpt_date"]').prop('disabled', true);
            $('[name="chatgpt_amount"], [name="chatgpt_date"]').parent().parent().show();
            $('#chatgpt_form').show();
            if (json_data['current_global_user_id'] === 433) {
                $("#chatgptinfo").after(`<div class="text-center"><button class="btn btn-danger" id="disablechatgpt" onclick="disableChatgptFeature(this)">Disable</button></div>`)
            }
        } 
        else {
            if (json_data['current_global_user_id'] === 433) {
                let chatgpt_generation = `
                    <div class="form-group row align-items-center enable_toggle">
                        <label class="col-md-3 text-center">
                            <svg height="20" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="20" width="80" height="60" rx="10" fill="#D3D3D3" stroke="#000" stroke-width="2"/><circle cx="30" cy="45" r="6" fill="#000"/><circle cx="70" cy="45" r="6" fill="#000"/><rect x="35" y="65" width="30" height="6" rx="3" fill="#000"/><line x1="50" y1="10" x2="50" y2="20" stroke="#000" stroke-width="2"/> <circle cx="50" cy="10" r="4" fill="#000"/></svg>
                            <b class="d-block"> Integrate Chatgpt</b>
                        </label>
                        <div class="col-md-9">
                            <input id="chatgpt_btn" type="checkbox" onclick="chatgptGeneration()">
                        </div>
                    </div>`;
                $('#chatgpt_form').prepend(chatgpt_generation);
            }
            $('#disablechatgpt').remove();
            $('#enable_chatgpt_generation div').hide();
            $('#chatgptinfo').hide();
            $('#chatgpt_form').show();
            $('[name="chatgpt_amount"]').prop({'disabled' : false, 'required' : true});
            $('[name="chatgpt_amount"], [name="chatgpt_date"]').parent().parent().hide();
            $('[name="chatgpt_amount"]').attr('min', '1');
        }

        if ('affiliate_dashboard_total_count' in json_data) {
            $('#enable_coupon_affiliate_dashboard').parent().parent().remove();
            $('#coupon_affiliate_dashboard').html(coupon_affiliate_dashboard);
            $('[name="affiliate_dashboard_count"]').val(json_data['affiliate_dashboard_total_count']);
            $('[name="affiliate_dashboard_amount"]').val(json_data['affiliate_dashboard_amount']);
            if (json_data['current_global_user_id'] === 433) {
                $('#coupon_affiliate_dashboard_edit_icon').parent().show();
            }
        } else {
            $('#coupon_affiliate_dashboard_edit_icon').parent().hide();
            if (!$('#enable_coupon_affiliate_dashboard').length) {
                if (json_data['current_global_user_id'] === 433) {
                    let coupon_affiliate_dashboard_chk_html = `
                        <div class="form-group row align-items-center">
                            <label class="col-md-3 text-center">
                                <i class="cui-credit-card"></i>
                                <b class="d-block">Activation Key Affiliate</b>
                            </label>
                            <div class="col-md-9">
                                <input id="enable_coupon_affiliate_dashboard" type="checkbox" onclick="displayCouponAffiliateForm()">
                            </div>
                        </div>
                    `;
                    $(coupon_affiliate_dashboard_chk_html).insertBefore('#coupon_affiliate_dashboard');
                    $('#coupon_affiliate_dashboard_edit_icon').hide();
                }
                $('#coupon_affiliate_dashboard').html(coupon_affiliate_dashboard).hide();
            }
        }
        $('[name="affiliate_dashboard_count"], [name="affiliate_dashboard_amount"]').prop('required', true);
        $('[name="affiliate_dashboard_count"], [name="affiliate_dashboard_amount"]').attr('min', '1');

        // Add a onlcick action to open website in new tab and extra classes for button.
        // replace method is used in client_name to escape the : 's
        let fqdn = json_data["fqdn"];
        $('#website_details input[name="fqdn"]').parent().addClass('input-group pb-3');
        $('#website_details input[name="fqdn"]').attr('onClick', `window.open('${fqdn}')`).css('cursor', 'pointer');
        $('#website_details input[name="fqdn"]').after(`
            <div class="input-group-append">
                <button class="btn btn-primary mx-auto" id="enable_migration" onclick="showDomainMigrationModal(${client_id}, '${client_name.replace(/'/g, "\\'")}', '${fqdn}')" data-dismiss="modal" data-toggle="tooltip" data-original-title="Click to migrate the domain."><i class="fa fa-sign-out"></i></button>
                <button class="btn btn-primary mx-1" onclick="configureSSL(this);" data-toggle="tooltip" data-original-title="Click to configure SSL"><i class="fa fa-lock" aria-hidden="true"></i></button>
            </div>
        `); 
        $('[data-toggle="tooltip"]').tooltip();
    });
}

function showLiveClassEnableForm() {
    let live_class_enable_input_html = `
        <div class="form-group row align-items-center">
            <label class="col-md-3 text-center">
                <i class="fa fa-street-view"></i>
                <b class="d-block">Live Class</b>
            </label>
            <div class="col-md-9">
                <input id="enable_live_class" type="checkbox" onclick="openLiveClassOptions()">
            </div>
        </div>
    `;
    $('#customer_live_class').html(live_class_enable_input_html);
}

function showPreviewUIFormFields() {
    if ($('#templates').val() || ($('#live_editor_with_template').prop('checked') && !$('#templates').val() && $('#preview_purchase_table').length)) {
        $('.ui_preview_date_field, .ui_preview_amount_field').show();
        $('#btn_enable_homepage_ui_preview').parent().show();
    } else {
        $('#live_editor_with_template').prop('checked', false);
        $('.ui_preview_date_field, .ui_preview_amount_field').hide();
    }
}


function createTemplatePreviewUI(json_data="") {
    let table_data = '';
    let customization_data = "";
    let options_html = "";
    let disable_options_html = ``;
    let no_of_theme = 0;
    let is_editor_available = 0;
    // Allow access if no user data is available or if the user is an admin (ID null or 433).
    let skip_user_check = !json_data;
    let is_admin = json_data?.current_global_user_id === null || json_data?.current_global_user_id === 433;
    // Sets permission flag based on user validation and admin check.
    let allow_by_user = skip_user_check || is_admin;
    // ads theme in the dropdown from here
    let themes = [["2", "- Educator"], ["3", "- Createor"], ["4", "- Yoga"], ["5", "- Music"], ["6", "- K5"]];
    customization_data =  json_data['ui_customization_data'];
    if (customization_data) {
        // preparing options for theme selection
        themes.forEach((element) => {
            if (!customization_data[0][1].includes(element[0])) {
                options_html += `<option value="${element[0]}">Theme ${element[0]} ${element[1]}</option>`;
            }
        });
        let template_transaction_type_mappng = {
            '2' : 'Theme 2 - Educator',
            '3' : 'Theme 3 - Creator',
            '4' : 'Theme 4 - Yoga',
            '5' : 'Theme 5 - Music',
            '6' : 'Theme 6 - K5'
        }
        customization_data[1].forEach((element) => {
            let purchased_product = '';
            if (element[3] == 7) {
                purchased_product = template_transaction_type_mappng[element[0]['template']]
                disable_options_html += `<option value="[${element[0]['template']}, 7]">${purchased_product}</option>`;
                no_of_theme += 1;
            } else if (element[3] == 8) {
                purchased_product = 'Live Editor';
                disable_options_html += `<option value="[-1, 8]">${purchased_product}</option>`;
                is_editor_available = 1;    
            } else if (element[3] === 9) {
                purchased_product = `${template_transaction_type_mappng[element[0]['template']]} + Live Editor`;
                disable_options_html += `<option value="[${element[0]['template']}, 9]">${purchased_product}</option>`;
                is_editor_available = 1;
            }

            table_data += `
                <tr>
                    <td>${purchased_product} </td>
                    <td>${element[1]}</td>
                    <td>${element[2]}</td>
                </tr>`;
        })
    } else {
        // preparing options for theme selection
        themes.forEach((element) => {
            options_html += `<option value="${element[0]}">Theme ${element[0]} ${element[1]}</option>`;
        });
    }

    let html =  `
        ${allow_by_user && options_html ? `<div class="ui_preview_field form-group row align-items-center" style="display:none;">
            <label class="col-md-3 text-center">
                <b>Select Themes</b>
            </label>
            <div class="col-md-9">
                <select id="templates" name="templates" class="form-control" style="width: 100% !important; height: 36px !important;" onchange="showPreviewUIFormFields()" required>
                    ${options_html}
                </select>
            </div>
        </div>` : ''}
        ${allow_by_user && (!customization_data || (customization_data[0].length < 3 ||  customization_data[0][2] == false))? `<div class="form-group row align-items-center ui_preview_field" style="display:none;">
            <label class="col-md-3 text-center">
                <b class="d-block">Enable Live Editor</b>
            </label>
            <div class="col-md-9">
                <input id="live_editor_with_template" type="checkbox" onclick="handleEnableLiveEditorBlock()">
            </div>
        </div>`: ''}
        <div class="ui_preview_amount_field form-group row align-items-center" id="template_amount_block" style="display:none;">
            <label class="col-md-3 text-center">
                <b>Feature Amount(₹)</b>
                <div class='small text-muted'>Exclusive of GST</div>
            </label>
            <div class="col-md-9">
                <input name="homepage_template_amount" class="form-control" type="number" step=".01" min="1" max="1000000" onKeyDown="restrictE(event)" oninput="validateInput(event)" required>
            </div>
        </div>
        <div class="ui_preview_date_field form-group row" id="template_date_block" style="display:none;">
            <label class="col-md-3 text-center"><div><b>Payment Date</b></div></label>
            <div class="col-md-9"><input class="form-control" name="template_payment_date" type="date" onclick="this.showPicker();" max="${new Date().toISOString().split('T')[0]}" required></div>
        </div>
        ${table_data ? `<div id="preview_purchase_table" class="ui_preview_field form-group row align-items-center" style="display:none;">
            <label class="col-md-3 text-center">
            </label>
            <div class="${options_html ? 'col-md-9': 'col-md-12'}">
                <table class="table table-bordered text-center">
                    <thead>
                        <tr>
                            <th>Template</th>
                            <th>Amount</th>
                            <th>Payment Date</th>
                        </tr>
                    </thead>
                    <tbody>
                    ${table_data}
                    <tbody>
               </table>
            </div>
        </div>` : ''}
        ${options_html ? `<div style="text-align: center; display:none;">
            <button class="btn btn-sm btn-primary" type="button" onclick="enableHomePagePreviewUI(this);" id="btn_enable_homepage_ui_preview">
                <i class="fa fa-dot-circle-o"></i> Submit
            </button>
        </div>
        <input type="submit" style="display: none;">` : ''}
        ${allow_by_user && disable_options_html.length ? `<div class="ui_preview_field form-group row align-items-center">
            <label class="col-md-3 text-center">
                <b>Disable Selected Themes</b>
            </label>
            <div class="col-md-8">
                <input type="checkbox" id="disable_option" onclick="disableOptionTheme()">
            </div>
        </div>` : ''}

        <div class="ui_preview_field form-group row align-items-center d-none" id="disable_option_container">
            <label class="col-md-3 text-center">
                <b>Select Themes For Disable</b>
            </label>
            <div class="col-md-9">
                <select id="disabletemplates" name="disabletemplates" class="form-control" style="width: 100% !important; height: 36px !important;" required>
                    ${disable_options_html}
                </select>
            </div>
            <div class="text-center w-100 mt-2"><button class="btn btn-danger" type="button" onclick="disableThemeHomepage(this, ${no_of_theme}, ${is_editor_available})"> Disable </button></div>
        </div>
        `;
    
    if (json_data) {
        $('#home_page_customozation').html(html);
        $('.ui_preview_field ').show();
    } else {
        $('#home_page_customozation').append(html);
    }
    $("#templates").prop('selectedIndex', '-1')
}

function validatePattern(ifsc_code) {
    var pattern = /[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!pattern.test(ifsc_code)) {
      alert("IFSC must be as it is given in passbook.");
      return false; // Prevent form submission
    }
    return true; // Allow form submission
  }

// enable t+2 modal 
function enableTPlus2(client_name, client_id, payment_method_label, currency_symbol) {
    let html = `
            <div class="modal-header">
                <h5 class="modal-title text-center">Enable T+2 Form for ${client_name}</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="container" style="text-align:left;">
                    <div class="row mb-2">
                        <div class="col-md-5" style="margin: auto 0;">
                            <strong>Choose Revenue Model</strong>
                        </div>
                        <div class="col-md-7">
                            <select class="form-control" id="select_revenue_model">
                                <option value="empty" style="background-color:#DCD9D9;text-align: center;">Choose a Revenue Model</option>
                                <option value="percentage_sharing" style="text-align: center;">Percentage Sharing</option>
                                <option value="base_price" style="text-align: center;">Base Price</option>
                            </select>
                        </div>
                    </div>
                    <div id="ask_percentage_for_base_price" class="row mb-2">
                        <div class="col-md-5 pr-1" style="margin: auto 0;">
                            <strong>Base Price Reduced To (%)<span class="small text-muted" > (EduGorilla's share)</span></strong>
                        </div>
                        <div class="col-md-7">
                            <input class="form-control" id="ask_percentage_value_for_base_price" type="number" min="0" max="100" step="1">
                        </div>
                    </div>
                    <div id="ask_percentage" class="row mb-2">
                        <div class="col-md-5" style="margin: auto 0;">
                            <strong>Percentage Value</strong>
                            <p class="small text-muted m-0">(Client's share)</p>
                        </div>
                        <div class="col-md-7">
                            <input class="form-control" id="ask_percentage_value" type="number" min="0" max="100" step="1">
                        </div>
                    </div>
                    <div class="row mb-2">
                        <div class="col-md-5" style="margin: auto 0;">
                            <strong>${payment_method_label}</strong>
                        </div>
                        <div class="col-md-7">
                            <input class="form-control" id="account_id" maxlength="${payment_method_label === 'Stripe Account ID'? 21 : 18}">
                        </div>
                    </div>
                    <div class="row mb-2">
                        <div class="col-md-5" style="margin: auto 0;">
                            <strong>Allow Cap Limit</strong>
                        </div>
                        <div class="col-md-7">
                            <input type="checkbox" id="allow_cap_limit">
                        </div>
                    </div>
                    <div id="cap_limit">
                        <div class="row mb-2" >
                            <div class="col-md-5" style="margin: auto 0;">
                                <strong>Choose Cap Limit Type</strong>
                            </div>
                            <div class="col-md-7">
                                <select class="form-control required" id="select_cap_limit_type">
                                    <option value="empty" style="background-color:#DCD9D9; text-align:center;" disabled="disabled">Choose a Cap Limit Type</option>
                                    <option value="transaction_amount" style="text-align: center;">Transaction Amount (${currency_symbol})</option>
                                    <option value="transaction_count" style="text-align: center;">Transaction Count</option>
                                    <option value="cap_limit_date" style="text-align: center;">Date</option>
                                </select>
                            </div>
                        </div>
                        <div class="row mb-2" id="cap_value">
                            <div class="col-md-5" style="margin: auto 0; padding-right: 0px;">
                                <strong>Enter Cap Limit Value
                                    <i class="fa fa-info-circle text-primary" data-toggle="tooltip" data-placement="top" data-original-title="System will check against this entered cap limit value based on the total transactions that have happened on the portal since the time it has been created."></i>
                                </strong>
                            </div>
                            <div class="col-md-7">
                                <input class="form-control" id="ask_cap_limit" type="number">
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-primary" onclick="enableClientTplus2(${client_id},'${payment_method_label}');">Submit</button>
                <button type="button" id="close_tplus2_modal" class="btn btn-secondary" data-dismiss="modal" aria-label="Close">Close</button>
            </div>`;
    $('#enableTPlus2 .modal-content').html(html);
    $('#enableTPlus2').modal(); 

    // Adding tooltip
    $(document).ready(function(){
        $('[data-toggle="tooltip"]').tooltip(); 
    });
    // ask for percentage after select Percentage Sharing
    $('#ask_percentage').hide();
    $('#ask_percentage_for_base_price').hide();
    $('#select_revenue_model').change(function() {
        if($("#select_revenue_model").val() === "percentage_sharing") {
            $('#ask_percentage').show();
            $('#ask_percentage_for_base_price').hide();
            $('#ask_percentage_value_for_base_price').val(null);
        }
        else if ($("#select_revenue_model").val() === "base_price") {
            $('#ask_percentage_value_for_base_price').val(100);
            $('#ask_percentage_for_base_price').show();
            $('#ask_percentage').hide();
            $('#ask_percentage_value').val(null);
        }
        else {
            $('#ask_percentage').hide();
            $('#ask_percentage_for_base_price').hide();
        }
    });
    $('#cap_limit').hide()
    $('#allow_cap_limit').click(function(){
        if ($('#allow_cap_limit').prop("checked") === true) {
            $('#cap_limit').show();
        }
        else {
            $('#cap_limit').hide();
        }
    });
    $('#select_cap_limit_type').change(function() {
        if($('#select_cap_limit_type').val() === "cap_limit_date") {
            $('#ask_cap_limit').attr('type', 'date');
        } 
        else { 
            $('#ask_cap_limit').attr('type', 'number');
        }
    });
}

function disableTPlus2(client_id) {
    // function to disable T+2 for those clients who have currently active t+2 enabled client
    if(confirm("Do you want to disable T+2 for this client ?")) {
        let url = `/api/v1/global_user/ajax_clients?action=disable_client_t_plus_2&client_id=${parseInt(client_id)}`;
        $.post(url, function(resp) {
            if(resp.status) {
                generateAlert(true, 'Successfully deactivate revenue relationship');
                getClientsDetails();
            } 
            else {
                generateAlert(false, "Something went wrong, try again later!");
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
    }
}               

function tabAggregatedCouponsMenu() {
    // This function should correspond to the first tab in the aggregated activation key sub-menu
    tabAllottedCouponGroupDetails();
}

function tabAggregatedRevenueSharingMenu() {
    // This function should correspond to the first tab in the aggregated revenue sharing sub-menu
    tabClientRevenueRelationship();
}

function tabPaymentTransactions() {
    let tab_id = 'tab_payment_transactions';
    $(`#${tab_id} .no_data`).hide();         // Hide empty HTML message in general. Doing it after the API call make it persist in eye for few seconds

    let url = `/api/v1/global_user/ajax_clients?action=payment_details&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        let api_response = response.result.data;
        let unit = api_response['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);

        let graph_ds = {
            'data': [],
            'unit': unit,
            'date_format': date_format,
            'yAxis': []
        };
        if(api_response['data'].length) {
            let transaction_amount = [];
            let transaction_count = [];
            $.each(api_response['data'], function(_, node) {
                transaction_amount.push({x: node[0], y:node[1]});
                transaction_count.push({x: node[0], y: node[2]});
            });

            // Push transaction_amount_data
            graph_ds['data'].push({
                label: 'Amount',
                data: transaction_amount,
                fill: false,
                borderColor: "#ff6384",
                yAxisID: 'y-axis-1',
            });

            // Push transaction_count_data
            graph_ds['data'].push({
                label: 'Number of Transactions',
                data: transaction_count,
                fill: false,
                borderColor: "#36a2eb",
                yAxisID: 'y-axis-2',
            });

            // Configuration for y-axis
            graph_ds['yAxis'] = [
                {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    id: 'y-axis-1',
                    scaleLabel: {
                        display: true,
                        labelString: 'Amount',
                    }
                },
                {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    id: 'y-axis-2',
                    gridLines: {
                        drawOnChartArea: false,     // only want the grid lines for one axis to show up
                    },
                    scaleLabel: {
                        display: true,
                        labelString: 'Number of Transactions',
                    }
                }
            ];
        }
        // Draw graph
        drawLineGraph(graph_ds, tab_id);
    });
}

// ####################################################################################################


// ####################################### Client's Details Page Functions ############################

function ownerDetailsEdit() {
    // Remove diabled
    $('#owner_details').find('input:not(input[name="leadsquared_customer_id"])').removeAttr('disabled');
    $('#owner_details').find('textarea').removeAttr('disabled');
    // Enable leadsquared_customer_id field only if it is empty
    if ($('#owner_details').find('input[name="leadsquared_customer_id"]').val() === '') {
        $('#owner_details').find('input[name="leadsquared_customer_id"]').removeAttr('disabled');
    }
    // Fade out the pencil icon (hiding would shake elements. hence fading out
    // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
    $('#owner_details_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
    // Add submit button
    $('#owner_details_submit_button').fadeIn();
}

function submitOwnerDetails() {
    // Check form validity
    let form_handle = $('#owner_details').parent();
    if(!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    // The names used for form keys were also written in update function.
    // If you make any change here, make sure they are reflected there as well.
    let data = {
        'name': $('#owner_details').find('[name="owner_name"]').val(),
        'numbers': [
            $('#owner_details').find('[name="owner_number_0"]').val(),
            $('#owner_details').find('[name="owner_number_1"]').val(),
        ],
        'emails': [
            $('#owner_details').find('[name="owner_email_0"]').val(),
            $('#owner_details').find('[name="owner_email_1"]').val(),
        ],
        'address': $('#owner_details').find('[name="owner_address"]').val(),
        'birthday': $('#owner_details').find('[name="owner_birthday"]').val()
    };
    if (!$('#owner_details').find('input[name="leadsquared_customer_id"]').is(':disabled')) {   // If the field is not disabled, then only update it
        let leadsquared_customer_id = $('#owner_details').find('input[name="leadsquared_customer_id"]').val();
        if (leadsquared_customer_id) {
            data['leadsquared_customer_id'] = leadsquared_customer_id
        }
    }
    let url = `/api/v1/global_user/ajax_clients?action=owner_detail_submit&client_id=${getCurrentClientId()}`;
    $.post(url, JSON.stringify(data), function(resp) {
        if(resp.status) {
            // Disable the input form fields
            $('#owner_details').find('input').attr('disabled', true);
            $('#owner_details').find('textarea').attr('disabled', true);
            // Fade in the pencil icon
            $('#owner_details_edit_icon').fadeTo(400, 1).tooltip('enable');
            // Hide the submit button
            $('#owner_details_submit_button').fadeOut();
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function bankAccountDetailsEdit() {
    // Remove diabled
    $('#bank_account_details').find('input').removeAttr('disabled').attr('required', 'required');
    // Fade out the pencil icon (hiding would shake elements. hence fading out
    // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
    $('#bank_account_details_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
    // Add submit button
    $('#bank_account_details_submit_button').fadeIn();
}

function submitBankAccountDetails() {
    const form_handle = $('#bank_account_details').parent();
    if(!form_handle[0].checkValidity()) {
        form_handle[0].reportValidity();
        return;
    }
    let data = {};
    let is_valid = true;
    $.each($('#bank_account_details input'), function(_, node) {
        if(node.name !== "bank_ifsc") {
            data[node.name] = node.value;
        }
        else {
            // Skip IFSC validation for international client.
            if($('#bank_account_details').data("is_international_client") || validatePattern(node.value)) {
                data[node.name] = node.value;
            } else {
                is_valid = false;
            }
        }
    });
    // Here adding this condition as we can't return in case of validity fail inside the each loop.
    if (!is_valid){
        return;
    }

    let url = `/api/v1/global_user/ajax_clients?action=bank_account_details_submit&client_id=${getCurrentClientId()}`;
    $.post(url, JSON.stringify(data), function(resp) {
        if(resp.status) {
            // Disable the input form fields
            $('#bank_account_details').find('input').attr('disabled', true);
            // Fade in the pencil icon and enable the tooltip
            $('#bank_account_details_edit_icon').fadeTo(400, 1).tooltip('enable');
            // Hide the submit button
            $('#bank_account_details_submit_button').fadeOut();
            // Show notification
            generateAlert(true, "Updated Successfully !");  
        } 
        else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}


function salesRepresentativeDetailsEdit(enable_forms_edit=true) {
    if(enable_forms_edit) {
        // Remove diabled
        $('#sales_representative_details').find('select').removeAttr('disabled');
        // Fade out the pencil icon (hiding would shake elements. hence fading out
        // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
        $('#sales_representative_details_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
        // Add submit button
        $('#sales_representative_details_submit_button').fadeIn();
    } else {
        $('#sales_representative_details').find('select').prop('disabled', true);
        $('#sales_representative_details_edit_icon').fadeTo(400, 1).tooltip('enable');
        $('#sales_representative_details_submit_button').fadeOut();
    }
}

function salesRepresentativeDetailsSubmit(btn_node) {
    let form_node = $(btn_node).parents('form')
    if(!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    let reprsentative_id = form_node.find("select[name='assigned_sales_representative']").val();
    let url = `/api/v1/global_user/ajax_clients?action=sales_representative_details_submit`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'reprsentative_id': reprsentative_id,
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            // Disable form edits
            salesRepresentativeDetailsEdit(false);
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function customerSuccessRepresentativeDetailsEdit(enable_forms_edit=true) {
    if(enable_forms_edit) {
        // Remove diabled
        $('#customer_success_representative_details').find('select').removeAttr('disabled');
        // Fade out the pencil icon (hiding would shake elements. hence fading out
        // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
        $('#customer_success_representative_details_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
        // Add submit button
        $('#customer_success_representative_details_submit_button').fadeIn();
    } else {
        $('#customer_success_representative_details').find('select').prop('disabled', true);
        $('#customer_success_representative_details_edit_icon').fadeTo(400, 1).tooltip('enable');
        $('#customer_success_representative_details_submit_button').fadeOut();
    }
}

function customerSuccessRepresentativeDetailsSubmit(btn_node) {
    let form_node = $(btn_node).parents('form')
    if(!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    let reprsentative_id = form_node.find("select[name='assigned_customer_success_representative']").val();
    let url = `/api/v1/global_user/ajax_clients?action=customer_success_representative_details_submit`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'reprsentative_id': reprsentative_id,
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            // Disable form edits
            customerSuccessRepresentativeDetailsEdit(false);
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function clientOnboardingTransactionsEdit(enable_forms_edit=true) {
    if(enable_forms_edit) {
        // Remove diabled
        $('#client_onboarding_transactions').find('input').removeAttr('disabled');
        // Fade out the pencil icon (hiding would shake elements. hence fading out
        // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
        $('#client_onboarding_transactions_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
        // Add submit button
        $('#client_onboarding_transactions_submit_button').fadeIn();
    } else {
        $('#client_onboarding_transactions').find('input').prop('disabled', true);
        $('#client_onboarding_transactions_edit_icon').fadeTo(400, 1).tooltip('enable');
        $('#client_onboarding_transactions_submit_button').fadeOut();
    }
}

function clientOnboardingTransactionsSubmit(btn_node) {
    let form_node = $(btn_node).parents('form')
    if(!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    let client_onboard_amount = form_node.find("[name='client_onboard_amount']").val();

    // If no amount was updated, then we don't make any API call and just disable the fields on submit
    if(!client_onboard_amount) {
        clientOnboardingTransactionsEdit(false);
    }
    // Update server
    let url = `/api/v1/global_user/ajax_clients?action=client_onboarding_transactions_submit`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'client_onboard_amount': client_onboard_amount,
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            // Disable form edits
            clientOnboardingTransactionsEdit(false);
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function openLiveClassOptions() {
    let html = `
        <div id="live_class_form_element">
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Feature Amount (₹)</b>
                    <div class='small text-muted'>Exclusive of GST</div>
                </label>
                <div class="col-md-9">
                    <input name="live_class_amount" class="form-control" type="number" step=".01" min="0" onKeyDown="restrictE(event)" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Payment Date</b>
                    <div class='small text-muted'>Renewal date will be counted from payment date.</div>
                </label>
                <div class="col-md-9">
                    <input name="payment_date" class="form-control" type="date" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" onfocus="this.showPicker()" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Number Of Parallel Live Classes</b>
                </label>
                <div class="col-md-9">
                    <select class="form-control" name="parallel_live_class_count" required>
                        <option value="" selected disabled> Select Parallel Class</option>
                        <option value="1"> 1 </option>
                        <option value="2"> 2 </option>
                    </select>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Max Participants Allowed</b>
                </label>
                <div class="col-md-9">
                    <select class="form-control" name="max_participants_allowed" required>
                        <option value="" selected disabled> Select Max Participants</option>
                        <option value="100"> 100 </option>
                        <option value="500" hidden> 500 </option>
                    </select>
                </div>
            </div>
            <div class="form-group row" style="display:none">
                <label class="col-md-3 text-center">
                    <b>Renewal Date</b>
                </label>
                <div class="col-md-9">
                    <input name="renewal_date" class="form-control" type="date" disabled required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Validity </b>
                    <div class='small text-muted'>In years</div>
                </label>
                <div class="col-md-9">
                    <input name="live_class_validity" class="form-control" type="number" min="1" onKeyDown="restrictE(event)" required>
                </div>
            </div>
            <div style="text-align: center;" class="mb-3">
                <button class="btn btn-sm btn-primary" type="button" onclick="enableLiveClass();" id="btn_enable_live_class">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>
            </div>
            <input type="submit" style="display: none;">
        </div>
    `;
    if ($('#enable_live_class')[0].checked === false) {
        $('#live_class_form_element').remove();
    } else {
        $('#customer_live_class div:first').after(html);
    }
}

function openVideoCourseOptions() {
    let html = `
        <div id="video_course_form_element">
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Feature Amount (₹)</b>
                    <div class='small text-muted'>Exclusive of GST</div>
                </label>
                <div class="col-md-9">
                    <input name="video_course_amount" class="form-control" type="number" step=".01" min="1" max="99999999" onKeyDown="restrictE(event)" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Payment Date</b>
                </label>
                <div class="col-md-9">
                    <input name="video_course_payment_date" class="form-control" type="date" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" onfocus="this.showPicker()" required>
                </div>
            </div>
            <div style="text-align: center;">
                <button class="btn btn-sm btn-primary" type="button" onclick="enableVideoCourse();" id="btn_enable_video_course">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>
            </div>
            <input type="submit" style="display: none;">
        </div>
    `;
    $('#enable_video_courses')[0].checked === false ? $('#video_course_form_element').remove() : $('#customer_video_course').append(html);
}

function openELibraryOptions() {
    let html = `
        <div id="e_library_form_element">
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Feature Amount (₹)</b>
                    <div class='small text-muted'>Exclusive of GST</div>
                </label>
                <div class="col-md-9">
                    <input name="e_library_amount" class="form-control" type="number" step=".01" min="1" max="99999999" onKeyDown="restrictE(event)" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Payment Date</b>
                </label>
                <div class="col-md-9">
                    <input name="e_library_payment_date" class="form-control" type="date" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" onfocus="this.showPicker()" required>
                </div>
            </div>
            <div style="text-align: center;">
                <button class="btn btn-sm btn-primary" type="button" onclick="enableELibrary();" id="btn_enable_e_library">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>
            </div>
            <input type="submit" style="display: none;">
        </div>
    `;
    $('#enable_e_library')[0].checked === false ? $('#e_library_form_element').remove() : $('#customer_e_library').append(html);
}

function editAffiliateDashboardCoupon(edit) {
    if (edit) {
        $('#coupon_affiliate_dashboard label div:first').html('<b>Add New Number of Affiliates</b><div class="small text-muted">Exclusive of old count</div>');
        $('[name="affiliate_dashboard_count"]').attr('data-affiliate_dashboard_previous_count', $('[name="affiliate_dashboard_count"]').val());
        $('[name="affiliate_dashboard_amount"]').attr('data-affiliate_dashboard_previous_amount', $('[name="affiliate_dashboard_amount"]').val());
        $('[name="affiliate_dashboard_count"], [name="affiliate_dashboard_amount"]').prop('disabled', false).val('');
        $('#coupon_affiliate_dashboard_submit_button').show();
        $('#coupon_affiliate_dashboard_edit_icon').hide();
    } else {
        $('#coupon_affiliate_dashboard label div:first').html('<b>Number Of Activation Key Affiliates</b>');
        $('[name="affiliate_dashboard_count"], [name="affiliate_dashboard_amount"]').prop('disabled', true);
        $('#coupon_affiliate_dashboard_submit_button').hide();
        $('#enable_coupon_affiliate_dashboard').parent().parent().remove();
        $('#coupon_affiliate_dashboard_edit_icon').show();
    }
}

function displayCouponAffiliateForm() {
    if ($('#enable_coupon_affiliate_dashboard').prop('checked')) {
        $('[name="affiliate_dashboard_count"], [name="affiliate_dashboard_amount"]').prop('disabled', false);
        $('#coupon_affiliate_dashboard_submit_button, #coupon_affiliate_dashboard').show();
    } else {
        $('#coupon_affiliate_dashboard_form')[0].reset();
        $('#coupon_affiliate_dashboard, #coupon_affiliate_dashboard_submit_button').hide();
    }
}

function couponAffiliatedDashboardSubmit(event) {
    event.preventDefault();
    let affiliate_dashboard_amount = parseFloat($('[name="affiliate_dashboard_amount"]').val());
    let affiliate_dashboard_count = parseInt($('[name="affiliate_dashboard_count"]').val());
    let url = `/api/v1/global_user/ajax_clients?action=submit_affiliate_coupon_dashboard`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'affiliate_dashboard_amount': affiliate_dashboard_amount,
        'affiliate_dashboard_count': affiliate_dashboard_count
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('[name="affiliate_dashboard_count"]').val(resp.result.data.total_number_of_affiliates);
            $('[name="affiliate_dashboard_amount"]').val(resp.result.data.total_affiliate_transaction_data);
            editAffiliateDashboardCoupon(false);
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function submitCeretificateGenerationForm(event) {
    event.preventDefault();
    let certificate_generation_feature_amount = parseFloat($('[name="ceretificate_generation_feature_amount"]').val());
    let certificate_generation_feature_pay_date = $('[name="certificate_generation_feature_payment_date"]').val();
    let url = `/api/v1/global_user/ajax_clients?action=enable_certificate_generation`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'certificate_generation_feature_amount': certificate_generation_feature_amount,
        'certificate_generation_feature_pay_date': certificate_generation_feature_pay_date
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('#enable_certificate_generation div').show();
            $('#enable_certificate_generation_btn').parent().parent().hide();
            $('#certificate_generation_form_submit_button').hide();
            $('[name="ceretificate_generation_feature_amount"], [name="certificate_generation_feature_payment_date"]').prop('disabled', true);
            $("#certificate_generation_form").after(`<div class="text-center"><button class="btn btn-danger" id="disablecertificate" onclick="disableCertificateFeature(this)">Disable</button></div>`)
            generateAlert(true, "Saved Successfully");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });;
}
function erpFeatureDisable(btn) {
    event.preventDefault();
    $(btn).prop("disabled", true);
    let final_decision = confirm("Are you sure you want to proceed with disabling ERP?");
    if (final_decision) {
        let url = `/api/v1/global_user/ajax_clients?action=disable_client_feature`;
        let request_ds = {
            'client_id': parseInt(getCurrentClientId()),
            'meta_key': 'ft_allow_erp',
            'transaction_type': null
        }

        $.post(url, JSON.stringify(request_ds), function (resp) {
            if (resp.status) {
            $('#erp_section').hide()
            $('#erp_hr').hide()
            generateAlert(true, "Saved Successfully");
            }
        }).fail(function () {
            generateAlert(false, "Something went wrong");
        }).always(function () {
            $(btn).prop("disabled", false);
        });
    }
    else{
        $(btn).prop("disabled", false);
    }
}
function disableCertificateFeature(btn) {
    event.preventDefault();
    $(btn).prop("disabled", true);
    let final_decision = confirm("All transactions related to this feature will be erased. \nAre you sure? ");
    if (final_decision) {
        let url = `/api/v1/global_user/ajax_clients?action=disable_client_feature`;
        let request_ds = {
            'client_id': parseInt(getCurrentClientId()),
            'meta_key': 'ft_allow_certificate_generation',
            'transaction_type': 13
        }

        $.post(url, JSON.stringify(request_ds), function (resp) {
            if (resp.status) {
                // Recreate the enable checkbox
                let enable_certificate_generation_html = `
                    <div class="form-group row align-items-center">
                        <label class="col-md-3 text-center">
                            <svg style="height: 15px;" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="...svg path..." fill="#000000"></path>
                            </svg>
                            <b class="d-block">Certificate Generation Feature</b>
                        </label>
                        <div class="col-md-9">
                            <input id="enable_certificate_generation_btn" type="checkbox" onclick="enableCertificateGeneration()">
                        </div>
                    </div>`;
                $('#disablecertificate').remove();
                $('#certificate_generation').prepend(enable_certificate_generation_html);
                $('#certificate_generation_form').show();
                $('[name="ceretificate_generation_feature_amount"], [name="certificate_generation_feature_payment_date"]').val('').prop('disabled', false) .parent().parent().hide();
                $('#enable_certificate_generation div').hide();
                $('#certificate_generation_form_submit_button').hide();
                $("#disablecertificate").prop("disabled",false);               
                generateAlert(true, "Saved Successfully");
            }
            else {
                generateAlert(false, "Sorry! Disabling this feature is not allowed.");
            }
        }).fail(function () {
            generateAlert(false, "Something went wrong");
        }).always(function () {
            $(btn).prop("disabled", false);
         });
    }
    else {
         $(btn).prop("disabled", false);
    }
}

function disableChatgptFeature(btn) {
    event.preventDefault();
    $(btn).prop("disabled", true);
    let final_decision = confirm("All transactions related to this feature will be erased. \nAre you sure? ");
    if (final_decision) {
        let url = `/api/v1/global_user/ajax_clients?action=disable_client_feature`;
        let request_ds = {
            'client_id': parseInt(getCurrentClientId()),
            'meta_key': 'ft_allow_chatgpt',
            'transaction_type': 18
        }
        $.post(url, JSON.stringify(request_ds), function (resp) {
            if (resp.status) {
                // Recreate the enable checkbox
                let chatgpt_generation = `
                <div class="form-group row align-items-center enable_toggle">
                    <label class="col-md-3 text-center">
                        <svg height="20" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="20" width="80" height="60" rx="10" fill="#D3D3D3" stroke="#000" stroke-width="2"/><circle cx="30" cy="45" r="6" fill="#000"/><circle cx="70" cy="45" r="6" fill="#000"/><rect x="35" y="65" width="30" height="6" rx="3" fill="#000"/><line x1="50" y1="10" x2="50" y2="20" stroke="#000" stroke-width="2"/> <circle cx="50" cy="10" r="4" fill="#000"/></svg>
                        <b class="d-block">Integrate Chatgpt</b>
                    </label>
                    <div class="col-md-9">
                        <input id="chatgpt_btn" type="checkbox" onclick="chatgptGeneration()">
                    </div>
                </div>`;
                $('#chatgpt_form').prepend(chatgpt_generation);
                $('#disablechatgpt').remove();
                $('#enable_chatgpt_generation div').hide();
                $('#chatgptinfo').hide();
                $('#certificate_generation_form_submit_button').hide();
                $('#chatgpt_form').show();
                $('[name="chatgpt_amount"]').prop({'disabled' : false, 'required' : true});
                $('[name="chatgpt_amount"], [name="chatgpt_date"]').val('').prop('disabled', false).parent().parent().hide();              
                $('[name="chatgpt_amount"]').attr('min', '1');
                generateAlert(true, "Saved Successfully");
            }
            else {
                generateAlert(false, "Sorry! Disabling this feature is not allowed.");
            }
        }).fail(function () {
            generateAlert(false, "Something went wrong");
        }).always(function () {
            $(btn).prop("disabled", false);
         });
    }
    else {
         $(btn).prop("disabled", false);
    }
}

function enableLiveClass() {
    if (!$('#live_class_form')[0].checkValidity()) {
        $('#live_class_form').find(':submit').click();
        return false;
    }
    let url = `/api/v1/global_user/ajax_clients?action=enable_live_class_for_client`;
    let renewal_date = new Date($('input[name="payment_date"]').val());
    renewal_date.setFullYear(renewal_date.getFullYear() + parseInt($("input[name=live_class_validity]").val()));
    let request_ds = {
        'client_id': getCurrentClientId(),
        'live_classes_count': $("select[name=parallel_live_class_count]").val(),
        'amount_charged': $("input[name=live_class_amount]").val(),
        'max_participants_allowed' : $('select[name="max_participants_allowed"]').val(),
        'payment_date': $('input[name="payment_date"]').val(),
        'live_class_renewal_date': renewal_date.toISOString().split('T')[0]
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('#live_class_form_element').hide()
            $('#customer_live_class div:first').show();
            $('#enable_live_class').prop('checked', false);
            let youtube_live_stream_enable_input_html = `
                <div class="form-group row align-items-center">
                    <label class="col-md-3 text-center">
                        <i class="fa fa-youtube-play"></i>
                        <b class="d-block">YouTube Live Stream</b>
                    </label>
                    <div class="col-md-9">
                        <input id="enable_youtube_live_stream" type="checkbox" onclick="openYouTubeLiveStreamOption()">
                    </div>
                </div>
            `;
            $('#customer_youtube_live_stream').html(youtube_live_stream_enable_input_html);
            $('#youtube_live_stream_title, #youtube_live_stream_form').show();
            let max_allowed_classes_on_pool_size = resp.result.data.allowed_max_classes_on_pool_size
            let rows_html = "";
            max_allowed_classes_on_pool_size.forEach((element) => {
                let max_classes_on_pool_size = JSON.parse(element[0])
                rows_html += `<tr>
                                <td>${Object.keys(max_classes_on_pool_size)[0]}</td>
                                <td>${Object.values(max_classes_on_pool_size)[0]}</td>
                                <td>${element[2]}</td>
                                <td>${element[1]}</td>
                                <td>${element[3]}</td>
                              </tr>`;
            });
            let table_html = `
                <div class="row" id="live_class_subscription_table">
                    <label class="col-md-3 text-center"></label>
                    <div class="col-md-9">
                        <table class="table table-bordered text-center">
                            <thead>
                                <tr>
                                    <th>Max Participants Allowed</th>
                                    <th>Max Allowed Classes</th>
                                    <th>Amount</th>
                                    <th>Payment Date</th>
                                    <th>Renewal Date</th>
                                </tr>
                            </thead>
                            <tbody>
                            ${rows_html}
                            <tbody>
                        </table>
                    </div>
                </div>`;
            if ($('#live_class_subscription_table').length) {
                $('#live_class_subscription_table').replaceWith(table_html);
            } else {
                $('#live_class_form').after(table_html);
            }
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function enableVideoCourse() {
    if (!$('#video_course_form')[0].checkValidity()) {
        $('#video_course_form').find(':submit').click();
        return false;
    }
    let amount_charged = $("input[name=video_course_amount]").val();
    let payment_date = $('input[name="video_course_payment_date"]').val();
    let url = `/api/v1/global_user/ajax_clients?action=enable_video_course_for_client`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'video_course_ids': "",             // Pass empty string if no data available
        'amount_charged': amount_charged,
        'payment_date': payment_date
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('#enable_video_courses').parent().parent().hide();
            $("input[name=video_course_amount], input[name=video_course_payment_date]").prop('disabled', true);
            let duplicate_video_course_section = `
                <div class="row">
                <div class="col-md-3 text-center">
                    <b>
                        Duplicate Video Courses
                        <div class="small text-muted">Update EduGorilla duplicated video courses</div>
                    </b>
                </div>
                <div class="col-md-9 d-flex justify-content-between" id="update_duplicated_video_courses">
                    <input type="checkbox" onchange="toggleDulicateVideoCourseFeature(this)">
                    <button class="btn btn-primary open_duplicate_video_course_modal" onclick="openSelectDuplicatedCoursesModal();" type="button" style="display: none;"><i class="nav-icon fa fa-edit"></i> Edit Duplicate Courses Selection</button>
                    <div id="toggle_duplicate_video_courses" style="display: none;">
                        <button class="btn btn-primary" onclick="saveToggleDulicateVideoCourseFeatureChanges(this);" type="button"><i class="fa fa-dot-circle-o"></i> Save</button>
                    </div>
                </div>
            </div>`;
            $("#btn_enable_video_course").parent().replaceWith(duplicate_video_course_section);
            $('#enable_video_course_section').show();
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function enableELibrary() {
    if (!$('#e_library_form')[0].checkValidity()) {
        $('#e_library_form').find(':submit').click();
        return false;
    }
    let amount_charged = $("input[name=e_library_amount]").val();
    let payment_date = $('input[name="e_library_payment_date"]').val();
    let url = `/api/v1/global_user/ajax_clients?action=enable_e_library_for_client`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'e_library_ids': "",             // Pass empty string if no data available
        'amount_charged': amount_charged,
        'payment_date': payment_date
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('#enable_e_library').parent().parent().hide();
            $("input[name=e_library_amount], input[name=e_library_payment_date]").prop('disabled', true);
            let duplicate_e_library_section = `
                <div class="row">
                    <div class="col-md-3 text-center">
                        <b>
                            Duplicate E-Libraries
                            <div class="small text-muted">Update EduGorilla duplicated E-Libraries</div>
                        </b>
                    </div>
                    <div class="col-md-9 d-flex justify-content-between" id="update_duplicated_e_libraries">
                        <input type="checkbox" onchange="toggleDulicateELibrariesFeature(this)">
                        <button style="display: none;" class="btn btn-primary open_duplicate_e_library_modal" onclick="openSelectDuplicatedCoursesModal('e_library');" type="button"><i class="nav-icon fa fa-edit"></i> Edit Duplicate Courses Selection</button>
                        <div id="toggle_duplicate_e_libraries" style="display: none;">
                            <button class="btn btn-primary" onclick="saveToggleDulicateELibraryFeatureChanges(this);" type="button"><i class="fa fa-dot-circle-o"></i> Save</button>
                        </div>
                    </div>
                </div>`;
            $("#btn_enable_e_library").parent().replaceWith(duplicate_e_library_section);
            $('#enable_e_library_section').show();
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function openYouTubeLiveStreamOption() {
    let html = `
        <div id="youtube_live_stream_form_element">
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Feature Amount (₹)</b>
                    <div class='small text-muted'>Exclusive of GST</div>
                </label>
                <div class="col-md-9">
                    <input name="youtube_live_stream_amount" class="form-control" type="number" step=".01" min="0" onKeyDown="restrictE(event)" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center">
                    <b>Payment Date</b>
                </label>
                <div class="col-md-9">
                    <input name="youtube_live_stream_payment_date" class="form-control" type="date" value="${new Date().toISOString().split('T')[0]}" max="${new Date().toISOString().split('T')[0]}" onfocus="this.showPicker()" required>
                </div>
            </div>
            <div style="text-align: center;" class="mb-1">
                <button class="btn btn-sm btn-primary" type="button" onclick="enableYouTubeLiveStream();" id="btn_enable_youtube_live_stream">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>
            </div>
            <input type="submit" style="display: none;">
        </div>
    `;
    $('#enable_youtube_live_stream')[0].checked === false ? $('#youtube_live_stream_form_element').remove() : $('#customer_youtube_live_stream').append(html);
}

function handleEnableLiveEditorBlock() {
    if($('#live_editor_with_template').prop('checked') && !$('#templates').val() && !$('#preview_purchase_table').length) {
        $('#live_editor_with_template').prop('checked', false);
        alert('Please select template');
        return false
    }
    showPreviewUIFormFields();
}

function showHideUIPrivewForm() {
    if($('#enable_ui_preview_btn').prop('checked')) {
        $('.ui_preview_field').show();
    } else {
        $('#templates').prop('selectedIndex', '-1');
        $('#live_editor_with_template').prop('checked', false);
        $('.ui_preview_field, .ui_preview_date_field, .ui_preview_amount_field').hide();
        $('#btn_enable_homepage_ui_preview').parent().hide();
    }
}

function enableCertificateGeneration() {
    if ($('#enable_certificate_generation_btn').prop('checked')) {
        $('[name="ceretificate_generation_feature_amount"], [name="certificate_generation_feature_payment_date"]').parent().parent().show();
        $('#certificate_generation_form_submit_button').show();
    } else {
        $('[name="ceretificate_generation_feature_amount"], [name="certificate_generation_feature_payment_date"]').parent().parent().hide();
        $('#certificate_generation_form_submit_button').hide();
    }
}

function chatgptGeneration() {
    if ($('#chatgpt_btn').prop('checked')) {
        $('[name="chatgpt_amount"], [name="chatgpt_date"]').parent().parent().show();
        $('#chatgpt_submit_button').show();
    } else {
        $('[name="chatgpt_amount"], [name="chatgpt_date"]').parent().parent().hide();
        $('[name="chatgpt_amount"], [name="chatgpt_date"]').val('').prop('disabled', false).parent().parent().hide();              
        $('[name="chatgpt_amount"]').attr('min', '1');
        $('#chatgpt_submit_button').hide();
    }
}

function chatgptForm(event) {
    $("chatgpt_submit_button").prop("disabled", true);
    event.preventDefault();
    let chatgpt_amount = parseFloat($('[name="chatgpt_amount"]').val());
    let chatgpt_date = $('[name="chatgpt_date"]').val();
    let url = `/api/v1/global_user/ajax_clients?action=enable_chatgpt_feature`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'chatgpt_amount': chatgpt_amount,
        'chatgpt_date': chatgpt_date
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('#enable_chatgpt_generation div').show();
            $('#chatgptinfo').show();
            $('.enable_toggle').hide();
            $('#chatgpt_submit_button').hide();
            $('[name="chatgpt_amount"], [name="chatgpt_date"]').prop('disabled', true);
            $("#chatgptinfo").after(`<div class="text-center"><button class="btn btn-danger" id="disablechatgpt" onclick="disableChatgptFeature(this)">Disable</button></div>`)
            generateAlert(true, "Saved Successfully");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });;
}

function enableHomePagePreviewUI(btn) {
    $(btn).prop("disabled", true)
    // Case when live editor is checked and template is not purchased then check full form 
    if ($('#live_editor_with_template').prop('checked') && !$('#templates').val() && !$('#preview_purchase_table').length) {
        if (!$('#home_page_customozation_form')[0].checkValidity()) {
            $('#home_page_customozation_form').find(':submit').click();
            return false;
        }
    } else {
        // Case when live editor is checked and template is purchased then check amount and date field
        let amount = $('input[name="homepage_template_amount"]')[0];
        if (amount.value === "") {
            amount.reportValidity();
            return false
        }
        let date = $('input[name="template_payment_date"]')[0];
        if (date.value === "") {
            date.reportValidity();
            return false
        }
    }

    let url = `/api/v1/global_user/ajax_clients?action=enable_new_ui_preview`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'template': $('[name="templates"]').val(),
        'homepage_template_amount': $('[name="homepage_template_amount"]').val(),
        'template_payment_date': $('[name="template_payment_date"]').val()
    }

    if ($('#live_editor_with_template').prop('checked')) {
        request_ds['enable_live_editor'] = true;
    }
    $.post(url, JSON.stringify(request_ds), function (resp) {
        if (resp.status) {
            createTemplatePreviewUI(resp.result.data)
            $('.ui_preview_date_field, .ui_preview_amount_field').hide();
            generateAlert(true, "Updated Successfully !");
            if ($('#theme_icon').length) {
                $('#theme_icon').show();
            }
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        generateAlert(false, "Something went wrong");
    }).always(()=>{
        $(btn).prop("disabled", false)

    });
}
function enableYouTubeLiveStream() {
    if (!$('#youtube_live_stream_form')[0].checkValidity()) {
        $('#youtube_live_stream_form').find(':submit').click();
        return false;
    }
    let url = `/api/v1/global_user/ajax_clients?action=enable_youtube_live_stream_for_client`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'amount_charged': $("input[name=youtube_live_stream_amount]").val(),
        'payment_date': $('#customer_youtube_live_stream input[name="youtube_live_stream_payment_date"]').val(),
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('#enable_youtube_live_stream').parent().parent().hide();
            $("#customer_youtube_live_stream input[name='youtube_live_stream_payment_date'], input[name=youtube_live_stream_amount]").prop('disabled', true);
            $('input[name=youtube_live_stream_amount]').parent().prev().find("b").html("Feature Amount (₹)");
            $("#btn_enable_youtube_live_stream").remove();
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function openDIYKitoptions(obj) {
    let html = `
        <div id="diy_kit_form_element">
            <div class="form-group row">
                <label class="col-md-3 text-center"><div><b>Feature Amount (₹)</b></div></label>
                <div class="col-md-9"><input class="form-control" type="number" name="DIY_kit_amount" value="" step="1" required="" min="1"></div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 text-center"><div><b>Payment Date</b></div></label>
                <div class="col-md-9"><input class="form-control" name="payment_date" type="date" onclick="this.showPicker();" max="${new Date().toISOString().split('T')[0]}" required></div>
            </div>
            <div style="text-align: center;">
                <button class="btn btn-sm btn-primary" type="button" onclick="enableDIYKit();" id="btn_enable_diy_kit">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>
            </div>
            <input type="submit" style="display: none;">
        </div>
    `;
    if (obj.checked){
        $('#diy_kit').append(html);
    } else {
        $('#diy_kit #diy_kit_form_element').remove();
    }
}

function enableDIYKit() {
    if (!$('#diy_kit_form')[0].checkValidity()) {
        $('#diy_kit_form').find(':submit').click();
        return false;
    }

    let url = `/api/v1/global_user/ajax_clients?action=enable_DIY_kit`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'enable_DIY_kit_feature_amount': $('#diy_kit_form_element input[name="DIY_kit_amount"]').val(),
        'enable_DIY_kit_feature_pay_date': $('#diy_kit_form_element input[name="payment_date"]').val()
    }
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            $('#btn_enable_diy_kit').parent().remove();
            $('#enable_DIY_kit_btn').parents('.form-group').remove();
            $('[name="DIY_kit_amount"], #diy_kit_form_element [name="payment_date"]').prop('disabled', true);
            generateAlert(true, "Saved Successfully");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

// ####################################################################################################


// ######################################## Activation Key's Tab Functions ####################################

function tabCouponUsage() {
    let tab_id = 'tab_coupon_usage';
    $(`#${tab_id} .no_data`).hide();         // Hide empty HTML message in general. Doing it after the API call make it persist in eye for few seconds
    let url = `/api/v1/global_user/ajax_clients?action=coupon_usage&client_id=${getCurrentClientId()}`;
    $.get(url, function(resp) {
        let api_response = resp.result.data;
        let unit = api_response['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);

        let graph_ds = {
            'data': [],
            'unit': unit,
            'date_format': date_format,
            'yAxis': [],
        };

        if(api_response['data'].length) {
            let coupon_usage_data = [];
            let availabel_coupon_data = [];
            $.each(api_response['data'], function(_, node) {
                coupon_usage_data.push({x: node[0], y:node[1]});
                availabel_coupon_data.push({x: node[0], y: node[2]});
            });
            
            // Push coupon_usage_data
            graph_ds['data'].push({
                label: 'Activation Key Usage',
                data: coupon_usage_data,
                fill: false,
                borderColor: "#ff6384",
                yAxisID: 'y-axis-1',
            });

            // Push availabel_coupon_data
            graph_ds['data'].push({
                label: 'Available Activation Key',
                data: availabel_coupon_data,
                fill: false,
                borderColor: "#36a2eb",
                yAxisID: 'y-axis-2',
            });

            // Configuration for y-axis
            graph_ds['yAxis'] = [
                {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    id: 'y-axis-1',
                    scaleLabel: {
                        display: true,
                        labelString: 'Activation Key Usage',
                    }
                },
                {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    id: 'y-axis-2',
                    gridLines: {
                        drawOnChartArea: false,     // only want the grid lines for one axis to show up
                    },
                    scaleLabel: {
                        display: true,
                        labelString: 'Available Activation Key',
                    }
                }
            ];
        }
        drawLineGraph(graph_ds, tab_id);
    });
}

function tabAllottedCouponGroupDetails() {
    if(!getCurrentClientId()) {
        // Their is a weird behaviour that need investigation. When the client details menu is popped out some API call for the
        // aggregated menu are made automatically, even befor the client id is set. Until that issue is not investoigated futher,
        // I am returnign back the control, without going further
        return
    }

    let url = `/api/v1/global_user/ajax_clients?action=allotted_coupon_detail&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        let html = "", data = response.result.data;
        if(data.length) {
            let exams_covered=null;
            $.each(data, function(_, row) {
                if(row[0] in PURCHASABLE_COUPON_GROUP_DETAILS) {
                    exams_covered = PURCHASABLE_COUPON_GROUP_DETAILS[row[0]]['coverage'].join(', ');
                } else {
                    // This may happen for some activation key groups to achieve a functionlity but are otherwise not purchasable
                    // Such group may cover all packages, hence no point of "validity" or "level_applicable".
                    exams_covered = '-';
                }
                html += `
                    <tr>
                        <td>${row[1]}</td>
                        <td>${row[6] != null ? row[6] : '<span class="small text-muted">not applicable</span>'}</td>
                        <td>${row[5] != null ? row[5] : '<span class="small text-muted">not applicable</span>'}</td>
                        <td>
                            <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${exams_covered}">
                                <i class="fa fa-info-circle fa-lg"></i>
                            </button>
                        </td>
                        <td>${row[2]}</td>
                        <td>${row[3] != null ? row[3] : 0}</td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Activation Key Group Name</th>
                            <th>Validity (days)</th>
                            <th>Level Applicable</th>
                            <th>Exams Covered</th>
                            <th>Total Issued</th>
                            <th>Currently Available</th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Activation Key Allotted</div>
                </div>`;
        }
        $('#tab_allotted_coupon_group_details').html(html);
        $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
    });
}

function tabCouponGroupPricesViewUpdate() {
    let url = `/api/v1/global_user/ajax_clients?action=coupon_group_prices&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        let html = "", data = response.result.data;
        let icon_tooltip_exam_details;
        if(data.length) {
            $.each(data, function(_, row) {
                if (row.length > 5) {
                    icon_tooltip_exam_details = 'Not Applicable';
                } else {
                    icon_tooltip_exam_details = PURCHASABLE_COUPON_GROUP_DETAILS[row[0]]['coverage'].join(', ')
                }
                html += `
                    <tr>
                        <td>${row[1]}</td>
                        <td>${row[2]}</td>
                        <td>${row.length > 5 ? `<span class="small text-muted">Not Applicable</span>` : row[3]}</td>
                        <td>
                            <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${icon_tooltip_exam_details}">
                                <i class="fa fa-info-circle fa-lg"></i>
                            </button>
                        </td>
                        <td>
                            <input class="form-control ${row.length > 5 ? 'non_editable_coupon_price' : 'editable_coupon_price'}" type="number" name="${row[0]}" value="${row[4]}" data-toggle="${row.length > 5 ? 'tooltip' : ''}" data-original-title="${row.length > 5 ? 'Not allowed to edit Live Classes, Video Course and E-Library Activation Key Prices' : ''}" disabled>
                        </td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Activation Key Group Name</th>
                            <th>Validity (days)</th>
                            <th>Level Applicable</th>
                            <th>Exams Covered</th>
                            <th>
                                <span>Price Per Activation Key</span>
                                <button class="btn btn-square" id="coupon_group_price_edit_icon" type="button" data-toggle="tooltip" data-original-title="Click to edit activation key group prices" style="background-color: transparent;" onclick="couponGroupPriceEdit()">
                                    <i class="icon-pencil icons mb-1"></i>
                                </button>
                            </th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>
                <div id="coupon_group_price_submit_button" style="display: none; text-align: center;">
                    <button class="btn btn-sm btn-primary" type="button" onclick="submitCouponGroupPriceEdit();">
                        <i class="fa fa-dot-circle-o"></i> Submit
                    </button>
                </div>`;
        } else {
            html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">Price is not set for any activation key. Client will not be able to purchase any activation key from the WL Admin Dashboard</div>
                </div>`;
        }
        $('#tab_coupon_group_prices').html(html);
        $('#tab_coupon_group_prices button').tooltip();                 // Initialize the added tooltips
    });
}

function tabManualAllotCoupon() {
    function updateCouponGroupDropdown() {
        let url = `/api/v1/global_user/ajax_clients?action=get_coupon_group_names&client_id=${getCurrentClientId()}`;
        $.get(url, function(resp) {
            if(resp.status) {
                let resp_data = resp.result.data;
                let html = "";
                $.each(resp_data, function(_, node) {
                    if (node.length > 3) {
                        html += `<option value='${node[0]} ${node[3]}'>${node[1]}</option>`;
                    } else {
                        html += `<option value='${node[0]}'>${node[1]} (${node[2]} days) </option>`;
                    }
                });
                $(`#tab_manual_allot_coupon select[name="coupon_group"]`).html(html)[0].selectedIndex = -1;
            }
        });
        // Update sales representative dropdown
        let sales_representative_html = '';
        ORGANIZATION_SALES_REPRESENTATIVE.map(node => {
            sales_representative_html += `<option value='${node[0]}'>${node[1]}</option>`;
        });
        $(`#tab_manual_allot_coupon select[name="sales_representative_id"]`).html(sales_representative_html)[0].selectedIndex = -1;
        // Updating the sales representative dropdown for delete activation keys model
        $(`#delete_allotted_activation_keys select[name="sales_representative_id"]`).html(sales_representative_html)[0].selectedIndex = -1;
    }

    $('#manual_created_coupons_table').html('');
    $('#tab_manual_allot_coupon input[name="coupon_quantity"]').val('');
    $('#tab_manual_allot_coupon input[name="coupon_creation_reason"]').val('');
    updateCreatedCouponsTable();                                            // Update Created Activation Key Table
    updateCouponGroupDropdown();                                            // Update Activation Key Group Dropdown
}

function couponGroupPriceEdit() {
    // Remove diabled
    $('#tab_coupon_group_prices').find('input.editable_coupon_price').removeAttr('disabled');
    // Fade out the pencil icon (hiding would shake elements. hence fading out
    // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
    $('#coupon_group_price_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
    // Enable tooltip for non editable prices.
    $('#tab_coupon_group_prices').find('input.non_editable_coupon_price').tooltip();
    // Add submit button
    $('#coupon_group_price_submit_button').fadeIn();
}

function submitCouponGroupPriceEdit() {
    let data = {};
    $.each($('#tab_coupon_group_prices input.editable_coupon_price'), function(_, node) {
        data[node.name] = parseFloat(node.value);
    });
    let url = `/api/v1/global_user/ajax_clients?action=coupon_group_prices_submit&client_id=${getCurrentClientId()}`;
    $.post(url, JSON.stringify(data), function(resp) {
        if(resp.status) {
            // Disable the input form fields
            $('#tab_coupon_group_prices').find('input.editable_coupon_price').attr('disabled', true);
            // Fade in the pencil icon
            $('#coupon_group_price_edit_icon').fadeTo(400, 1).tooltip('enable');
            // Disable tooltip for non editable prices.
            $('#tab_coupon_group_prices').find('input.non_editable_coupon_price').tooltip('disable');
            // Hide the submit button
            $('#coupon_group_price_submit_button').fadeOut();
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function updateCreatedCouponsTable(page_id = 1) {
    function generateCouponsHistoryTableHTML(data) {
        let html = "";
        if(data.length) {
            $.each(data, function(idx, node) {
                html += `
                    <tr>
                        <td>${idx + 1 + (page_id - 1) * 10}</td>
                        <td>${node[1]}</td>
                        <td>${node[2]}</td>
                        <td>${node[4]}</td>
                        <td>${node[5]}</td>
                        <td>${node[6]}</td>
                        <td>${node[7]}</td>
                        <td style="min-width: 17em">
                            <div>${showFormattedDate(node[3])}</div>
                            <div class="small text-muted">${getTimeDifference(node[3])}</div>
                        </td>
                        <td>
                            <button class="btn btn-sm btn-primary mb-1" onclick="downloadManualAllottedCouponByBatch(this, ${node[0]}, '${node[5]}', '${node[1]}')" data-toggle="${node[8] ? 'tooltip' : ''}" data-original-title="${node[8] ? 'These activation key can be used by the client from the WL-Admin panel Activation Key> Allot/Remove section.' : ''}" ${node[8] ? 'disabled' : ''}>Download</button>
                            <button class="btn btn-sm btn-danger mb-1" onclick="deleteAllottedCouponByBatch(${node[0]}, '${node[4]}', ${node[6]}, ${node[10]}, ${node[11]}, ${node[12]}, '${node[5]}', ${page_id})" data-toggle="${node[9] ? 'tooltip' : ''}" data-original-title="${node[9] ? 'These allotted activation keys cannot be deleted, as some of them have already been used by the client.' : ''}" ${node[9] ? 'disabled' : ''}><i class="fa fa-trash" aria-hidden="true"></i></button>
                        </td>
                    </tr>`;
            });
            html = `
                <div class="table-responsive mt-4">
                    <table class="table table-bordered text-center">
                        <thead class="thead-light">
                            <tr>
                                <th>#</th>
                                <th>Admin User</th>
                                <th>Sales Representative</th>
                                <th>Activation Key Group</th>
                                <th>Validity(Days)</th>
                                <th>Activation Key Count</th>
                                <th>
                                    <div>Sales Amount</div>
                                    <div class="small text-muted">Exclusive of GST</div>
                                </th>
                                <th>Date Created</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>${html}</tbody>
                    </table>
                </div>`;
        }
        return html;
    }

    let url = `/api/v1/global_user/ajax_clients?action=get_created_coupons_data&client_id=${getCurrentClientId()}&page=${page_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
                html_table = generateCouponsHistoryTableHTML(json_data['paged_results']);
                let no_of_pages = Math.ceil(json_data['count'] / 10);
                if(no_of_pages > 1) {
                    // Show Pagination only if "no_of_pages" is more than 1
                    let pages_with_pagination = pagination(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            html_footer += `
                                <li onclick="updateCreatedCouponsTable(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    html_footer = `
                        <nav aria-label="...">
                            <ul class="pagination flex-wrap">
                                ${html_footer}
                            </ul>
                        </nav>`;
                }
            }
            $('#manual_created_coupons_table').html(html_table);
            $('#manual_created_coupons_table tr button').tooltip();
            $('#manual_created_coupons_pagination').html(html_footer);
        }
    });

}

function deleteAllottedCouponByBatch(batch_id, activation_key_group, coupon_count, coupon_group_id, coupon_type, tracking_id, validity, page_id) {
    let batch_data = {
        "batch_id": batch_id,
        "coupon_group_id": coupon_group_id,
        "coupon_type": coupon_type,
        "tracking_id": tracking_id,
        "page_id": page_id
    }
    $('#delete_allotted_activation_keys table').html(`
        <thead class="thead-light">
            <tr>
                <th>Activation Key Group</th>
                <th>Activation Key Count</th>
                <th>Validity(Days)</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td id="activation_key_group">${activation_key_group}</td>
                <td id="coupon_count">${coupon_count}</td>
                <td>${validity}</td>
            </tr>
        </tbody>
    `).data("batch_data",batch_data);
    $('#delete_allotted_activation_keys form textarea[name="delete_reason"]').val('');
    // Hide client modal before to show delete modal
    $('#clients_detail_modal').toggle('modal');
    $('#delete_allotted_activation_keys').modal('show');
    // Used to fix the backgroud scroll issue
    $('body').css('overflow', 'hidden');
}

function deleteAllotCouponFormSubmit(btn) {
    let form_handle = $('#delete_allotted_activation_keys form');
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    let sales_representative_id = $(`#delete_allotted_activation_keys select[name="sales_representative_id"]`).val().trim();
    if (!sales_representative_id) {
        generateAlert(false, "Please select the sales representative.");
        return;
    }
    let coupon_deletion_reason = $('#delete_allotted_activation_keys textarea[name="delete_reason"]').val().trim();
    if (!coupon_deletion_reason) {
        generateAlert(false, "Kindly provide a reason for the deletion of the allotted coupons.");
        $('#delete_allotted_activation_keys textarea[name="delete_reason"]').val('');       // Reset blank spaces
        return;
    }

    let errors = []
    let batch_data = $(`#delete_allotted_activation_keys table`).data('batch_data');
    if (!batch_data) {
        errors.push('batch_data');
    }
    let activation_key_group_name = $(`#delete_allotted_activation_keys table #activation_key_group`).text().trim();
    if (!activation_key_group_name || activation_key_group_name === '') {
        errors.push('activation_key_group');
    }
    let coupon_count = $(`#delete_allotted_activation_keys table #coupon_count`).text().trim();
    if (!coupon_count || Number(coupon_count) === NaN) {
        errors.push('coupon_count');
    }
    if (errors.length > 0) {
        console.log(`Invalid data ${errors.join(', ')}`);
        generateAlert(false, "Error on delete allotted coupons.");
        return;
    }
    if(!confirm("Are you sure want to delete ?")) {
        return false;
    }
    let request_ds = {
        'sales_representative_id': sales_representative_id,
        'coupon_group': activation_key_group_name,
        'coupon_quantity': parseInt(coupon_count),
        'coupon_deletion_reason': coupon_deletion_reason,
        'batch_id': parseInt(batch_data.batch_id),
        'coupon_group_id': parseInt(batch_data.coupon_group_id),
        'coupon_type': parseInt(batch_data.coupon_type),
        'tracking_id': parseInt(batch_data.tracking_id)
    };
    // Disable Delete Allot activation key button
    $(btn).prop('disabled', true);
    let url = `/api/v1/global_user/ajax_clients?action=delete_allotted_coupons&client_id=${getCurrentClientId()}`;
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            $('#delete_allotted_activation_keys form textarea[name="delete_reason"]').val('');
            $(`#delete_allotted_activation_keys table`).html('').removeData('batch_data');
            $('#delete_allotted_activation_keys').modal('hide');
            generateAlert(true, "Delete alloted coupons successfully.");
            // Refresh the changes after successfully delete allotted coupons data.
            let page_id = parseInt(batch_data.page_id) || 1;
            updateCreatedCouponsTable(page_id);
            $(btn).prop('disabled', false);
        } else {
            generateAlert(false, resp.msg);
            // Enable Delete Allot activation key button            
            $(btn).prop('disabled', false);
        }
    }).fail(function() {
        generateAlert(false, 'Something went wrong');
        // Enable Delete Allot activation key button        
        $(btn).prop('disabled', false);
    });
}

function downloadManualAllottedCouponByBatch(btn_node, batch_id, validity, coupon_group_name) {
    // Disable the download button to prevent repeated clicks. This is important because for large activation key, files will be generated in batches.
    $(btn_node).prop('disabled', true);

    let url = `/api/v1/global_user/ajax_clients?action=download_coupons_code&client_id=${getCurrentClientId()}&batch_id=${batch_id}`;
    $.get(url, async function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            // Taken the batch size of 10000 to avoid any corruption in file.
            let per_page_max_rows = 10000, splitted_batch_number = 1;
            for(let st_idx = 0; st_idx < json_data.length; st_idx += per_page_max_rows) {
                let end_idx = Math.min(json_data.length, st_idx + per_page_max_rows);
                let curr_batch_data = json_data.slice(st_idx, end_idx);
                let csv_data = "S. No.,Activation Key Code,Validity(Days)\n";
                $.each(curr_batch_data, function(idx, row) {
                    csv_data += `${(splitted_batch_number-1)*per_page_max_rows + (idx+1)},${row[0]},${row[1]}\n`;
                });
                // When there is a possibility of multiple batch, then keep batch name in file name, otheriwse no need to complicate the name.
                let file_name;
                if(json_data.length/per_page_max_rows < 1) {
                    file_name = `${coupon_group_name.replace(/ /g, '_')}`+`_${validity}_days`+`.csv`;
                } else {
                    file_name = `${coupon_group_name.replace(/ /g, '_')}`+`_${validity}_days - Batch ${splitted_batch_number}`+`.csv`;
                }
                // Check if the element is already in DOM
                if (!document.getElementById("csvHiddenLink")) {
                    $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
                }
                let hiddenElement = document.getElementById("csvHiddenLink");
                hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv_data);           // Add the string formated activation key data into the href in encoded URI format
                hiddenElement.target = '_blank';
                hiddenElement.download = file_name;                                                  // File name
                hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV file
                splitted_batch_number += 1;
            }
            $(btn_node).prop('disabled', false);
        } else {
            generateAlert(false, "Something went wrong");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function manualAllotCouponFormSubmit() {
    let form_handle = $('#tab_manual_allot_coupon form');
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }

    if(!confirm("Are you sure ?")) {
        return false;
    }

    let coupon_group_id = $(`#tab_manual_allot_coupon select[name="coupon_group"]`).val();
    let coupon_type;
    let coupon_data_list = coupon_group_id.split(" ");
    if (coupon_data_list.length > 1) {
        coupon_group_id = coupon_data_list[0];
        coupon_type = coupon_data_list[1];
    }
    let sales_representative_id = $(`#tab_manual_allot_coupon select[name="sales_representative_id"]`).val();
    let coupon_quantity = $('#tab_manual_allot_coupon input[name="coupon_quantity"]').val();
    let coupon_sales_amount = $('#tab_manual_allot_coupon input[name="coupon_sales_amount"]').val();
    let coupon_creation_reason = $('#tab_manual_allot_coupon input[name="coupon_creation_reason"]').val();

    let request_ds = {
        'sales_representative_id': sales_representative_id,
        'coupon_group': coupon_group_id,
        'coupon_quantity': coupon_quantity,
        'coupon_sales_amount': parseFloat(coupon_sales_amount),
        'coupon_creation_reason': coupon_creation_reason
    };
    if (coupon_type) {
        request_ds['coupon_type'] = coupon_type;
    }

    $('button[name="allot_coupons_btn"]').prop('disabled', true);                                   // Disable Allot activation key button
    let url = `/api/v1/global_user/ajax_clients?action=create_coupons&client_id=${getCurrentClientId()}`;
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            updateCreatedCouponsTable();                                                            // Update created activation key table to show recently created activation key
            generateAlert(true, 'Successfully Alloted');
            $('button[name="allot_coupons_btn"]').prop('disabled', false);                          // Enable Allot activation key button
            $(`#tab_manual_allot_coupon select[name="coupon_group"]`)[0].selectedIndex = -1;        // Reset coupon_group dropdown
            $(`#tab_manual_allot_coupon input[name="coupon_quantity"]`).val('');                    // Reset coupon_quantity dropdown
            $(`#tab_manual_allot_coupon input[name="coupon_creation_reason"]`).val('');             // Reset activation key creation reason
            $(`#tab_manual_allot_coupon input[name="coupon_sales_amount"]`).val('');                // Reset activation key sales amount
            $(`#tab_manual_allot_coupon select[name="sales_representative_id"]`)[0].selectedIndex = -1;        // Reset coupon_group dropdown
        } else {
            generateAlert(false, 'Something went wrong');
            $('button[name="allot_coupons_btn"]').prop('disabled', false);                          // Enable Allot activation key button
        }
    }).fail(function() {
        generateAlert(false, 'Something went wrong');
        $('button[name="allot_coupons_btn"]').prop('disabled', false);                              // Enable Allot activation key button
    });
}

// ####################################################################################################


// ############################# Runtime Revenue Sharing Functions ####################################

function tabClientRevenueSettlementTransactions(page_id=1) {
    function generateRevenueSharingTransactionsTableHTML(data) {
        let html = "";
        if(data.length) {
            $.each(data, function(idx, node) {
                let package_ds = node[1];
                let prices = node[7] ? JSON.parse(node[7]).packages_price : {};
                let item_count = [package_ds[0], package_ds[1], package_ds[2], package_ds[3], package_ds[4], package_ds[5]].filter(Boolean).length;
                let package_list = '';
                if(package_ds) {
                    package_list += package_ds[0] ? `<li><div style="text-align:left;"><strong>Test Series:</strong> ${package_ds[0]} <div class="small text-muted" style="text-align:left;">${item_count > 1 ? `Price: ${prices.ts}&nbsp;&nbsp;` : ''} <span>Validity: ${node[2]} days</span></div></div></li>` : '';
                    package_list += package_ds[4] ? `<li><div style="text-align:left;"><strong>Book:</strong> ${package_ds[4] } ${item_count > 1 ? `<div class="small text-muted" style="text-align:left;">Price: ${prices.book}</div>` : ''}</div></li>` : '';
                    package_list += package_ds[5] ? `<li><div style="text-align:left;"><strong>P.I:</strong> ${package_ds[5]} ${item_count > 1 ? `<div class="small text-muted" style="text-align:left;">Price: ${prices.pi}</div>` : ''}</div></li>` : '';
                    package_list += package_ds[1] ? `<li><div style="text-align:left;"><strong>Video Course:</strong> ${package_ds[1]} ${item_count > 1 ? `<div class="small text-muted" style="text-align:left;">Price: ${prices.vdco}</div>` : ``}</div>` : '';
                    package_list += package_ds[2] ? `<li><div style="text-align:left;"><strong>E-Book Course:</strong> ${package_ds[2]} ${item_count > 1 ? `<div class="small text-muted" style="text-align:left;">Price: ${prices.ebco}</div>` : ``}</div>` : '';
                    package_list += package_ds[3] ? `<li><div style="text-align:left;"><strong>Live Class Course:</strong> ${package_ds[3]} ${item_count > 1 ? `<div class="small text-muted" style="text-align:left;">Price: ${prices.lcco}</div>` : ``}</div></li>` : '';
                    package_list = `<ul class="mb-0">${package_list}</ul>`;
                }
                let pacage_type = node[3];
                let package_type_list = ''; 
                if(pacage_type) {
                    package_type_list += pacage_type[0] ? `<li><div style="text-align:left;"><strong>Test Series:</strong> ${pacage_type[0] }</div></li>` : '';
                    package_type_list += pacage_type[1] ? `<li><div style="text-align:left;"><strong>Video Course:</strong> ${pacage_type[1]}</div></li>` : '';
                    package_type_list += pacage_type[2] ? `<li><div style="text-align:left;"><strong>E-Book Course:</strong> ${pacage_type[2]}</div></li>` : '';
                    package_type_list += pacage_type[3] ? `<li><div style="text-align:left;"><strong>Live Class Course:</strong> ${pacage_type[3]}</div></li>` : '';
                    package_type_list = `<ul class="mb-0">${package_type_list}</ul>`;
                }
                html += `
                    <tr>
                        <td>${idx + 1 + (page_id - 1) * 25}</td>
                        <td>${node[0]}</td>
                        <td>
                            <div>${package_list}</div>
                        </td>
                        <td>${package_type_list}</td>
                        <td>${node[4]}</td>
                        <td>${node[5] === null ? '-' : node[8] === 'razor' ? node[5] - parseFloat((node[5] * (0.295 / 100)).toFixed(2)) : node[5]}</td>
                        <td style="min-width: 17em">
                            <div>${showFormattedDate(node[6])}</div>
                            <div class="small text-muted">${getTimeDifference(node[6])}</div>
                        </td>
                    </tr>`;
            });
            html = `
                <div class="table-responsive">
                    <table class="table table-bordered text-center">
                        <thead class="thead-light">
                            <tr>
                                <th>#</th>
                                <th>Name</th>
                                <th>Package Name</th>
                                <th>Package Type</th>
                                <th>Amount</th>
                                <th>Client Earning</th>
                                <th>Date Created</th>
                            </tr>
                        </thead>
                        <tbody>${html}</tbody>
                    </table>
                </div>`;
        }
        return html;
    }

    let url = `/api/v1/global_user/ajax_clients?action=get_revenue_settlement_transactions&client_id=${getCurrentClientId()}&page=${page_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data, html='';
            if(json_data['paged_results'].length) {
                let html_table = "", html_footer = "";
                html_table = generateRevenueSharingTransactionsTableHTML(json_data['paged_results']);
                let no_of_pages = json_data['page_count'];
                if(no_of_pages > 1) {
                    // Show Pagination only if "no_of_pages" is more than 1
                    let pages_with_pagination = pagination(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            html_footer += `
                                <li onclick="tabClientRevenueSettlementTransactions(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    html_footer = `
                        <div class="row justify-content-center mt-3">
                            <nav aria-label="...">
                                <ul class="pagination flex-wrap">
                                    ${html_footer}
                                </ul>
                            </nav>
                        </div>`;
                }
                html = html_table + html_footer;
            } else {
                html = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No payment transactions happened for this client</div>
                    </div>`;
            }
            $('#tab_client_revenue_settlement_transactions').html(html);
        }
    });
}

function tabClientRevenueRelationship() {
    function generateHTMLData(revenue_relationship) {
        let html = '';
        if (revenue_relationship['model_code'] == 1) {
            // Order package by package code.
            let ordered_pack_type = {};
            Object.keys(revenue_relationship['model_breakdown']).sort((a,b) => { 
                return parseInt(a.split('_')[1]) - parseInt(b.split('_')[1])
            }).forEach(key => {
                ordered_pack_type[key] = revenue_relationship['model_breakdown'][key];
            });
            $.each(ordered_pack_type, function(pack_type, node_pack_type) {
                let table_html = '';
                // Order package nodes by number of days.
                let ordered_node_pack_type = {};
                Object.keys(node_pack_type).sort().forEach(key => {
                    ordered_node_pack_type[key] = node_pack_type[key];
                });
                $.each(ordered_node_pack_type, function(validity, base_price) {
                    table_html += `
                        <tr>
                            <th>${validity}</th>
                            <th>${base_price.toFixed(2)}</th>
                        </tr>
                        `;
                });
                let course_suffix = '';
                if (pack_type === VIDEO_COURSE_PACK_TYPE){
                    course_suffix = " (Video Course)";
                } else if (pack_type === EBOOK_COURSE_PACK_TYPE) {
                    course_suffix = " (eBook Course)";
                }  else if (pack_type === LIVE_CLASS_COURSE_PACK_TYPE) {
                    course_suffix = " (Live Class Course)";
                } else if (pack_type === ERP_SCHOOL_FEES_PACK_TYPE) {
                    course_suffix = " (Fees)";
                }
                table_html = `
                    <table class="table table-sm table-hover table-bordered text-center">
                    <thead class="thead-light">
                    <tr>
                        <th colspan="2">Package Type ${pack_type.split('_')[1]}${course_suffix}<div class="small text-muted">Code: ${pack_type}</div></th>
                    </tr>
                    </thead>
                    <thead>
                        <tr>
                            <th style="border-bottom-width: 0px; border-top-width: 0px;">Days</th>
                            <th style="display:grid; border-bottom-width: 0px; border-left-width: 0px; border-top-width: 0px;">Base Price <span class="small text-muted">(EduGorilla's Share)<span></th>
                        </tr>
                    </thead>
                    <tbody>
                        ${table_html}
                    </tbody>
                    </table>`;
                html += table_html;
            });
            // Without table responsiveness being on the outer div block, a table with 2 columns is not occupying 100% width of the parent container
            html = `
                <p class="text-center font-weight-bold"><u>Base Price Model</u></p>
                <div class="table-responsive">
                    ${html}
                </div>`;
        } else if(revenue_relationship['model_code'] == 2) {
            html = `
                <p class="text-center font-weight-bold"><u>Percent Share Model</u></p>
                <form class="form-horizontal">
                    <div class="form-group row justify-content-center text-center">
                        <label class="col-lg-2 col-form-label">
                            <div><strong>Revenue Share %</strong></div>
                            <div class="small text-muted">Percentage of selling price client will receive from EduGorilla</div>
                        </label>
                        <div class="col-md-6">
                            <input class="form-control" type="text" disabled="" placeholder=${revenue_relationship['model_breakdown']}>
                        </div>
                    </div>
                </form>`;
        }
        return html;
    }

    if(!getCurrentClientId()) {
        // Their is a weird behaviour that need investigation. When the client details menu is popped out some API call for the
        // aggregated menu are made automatically, even befor the client id is set. Until that issue is not investoigated futher,
        // I am returnign back the control, without going further
        return
    }

    let url = `/api/v1/global_user/ajax_clients?action=revenue_relationship_details&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(resp) {
        let html = "";
        if(resp.status) {
            html += `
            <div class="card" style="">
                <div class="card-header">
                    <i class="fa fa-align-justify"></i>
                    <strong>Revenue Sharing Details</strong>
                </div>
                <div class="card-body" id="revenue_sharing_details">
                    <form class="form-horizontal">
                        <div class="form-group row justify-content-center text-center">
                            <label class="col-lg-2 col-form-label">
                                <div><strong>${resp.result.data.account_id.substring(0, 5) === 'acct_' ? 'Stripe' : 'Razorpay'} Account Id</strong></div>
                            </label>
                            <div class="col-md-6">
                                <input class="form-control" type="text" disabled="" placeholder="${resp.result.data.account_id}">
                            </div>
                        </div>
                        <div class="form-group row justify-content-center text-center">
                            <label class="col-lg-2 col-form-label">
                                <div><strong>Enabled On</strong></div>
                            </label>
                            <div class="col-md-6">
                                <input class="form-control" type="text" disabled="" placeholder="${showFormattedDate(resp.result.data.date_created)}">
                            </div>
                        </div>
                        <div class="form-group row justify-content-center text-center">
                            <label class="col-lg-2 col-form-label">
                                <div><strong>Enabled By</strong></div>
                            </label>
                            <div class="col-md-6">
                                <input class="form-control" type="text" disabled="" placeholder="${resp.result.data.global_user_name ? resp.result.data.global_user_name : '--:--'}">
                            </div>
                        </div>
                    </form>
                </div>
            </div>`;
            let revenue_relationship = {
                'model_code': resp.result.data['revenue_relationship_model_code'],
                'model_breakdown': JSON.parse(resp.result.data['revenue_relationship_breakdown'])
            }
            let temp_current_html = generateHTMLData(revenue_relationship);
            html += `
                <div class="card" style="">
                    <div class="card-header">
                        <i class="fa fa-align-justify"></i>
                        <strong>Current Revenue Sharing</strong>
                    </div>
                    <div class="card-body" id="current_revenue_sharing">
                        ${temp_current_html}
                    </div>
                </div>`;
            
            // upcoming revenue relationship details
            if ('meta_value' in resp.result.data) {
                let upcoming_revenue_relationship_details = JSON.parse(resp.result.data['meta_value']);
                let upcoming_revenue_relationship = {
                    'cap_limit' : upcoming_revenue_relationship_details['cap_limit_type'] === 'cap_limit_date' ? showFormattedDate(upcoming_revenue_relationship_details['cap_limit'], false) : upcoming_revenue_relationship_details['cap_limit'],
                    'model_code': upcoming_revenue_relationship_details['cap_limit_revenew_model']['model_code'],
                    'model_breakdown': upcoming_revenue_relationship_details['cap_limit_revenew_model']['model_breakdown'],
                    'cap_limit_type' : upcoming_revenue_relationship_details['cap_limit_type']
                }
                let temp_upcoming_html = generateHTMLData(upcoming_revenue_relationship);
                let cap_limit_type_html_sub_string_mapping = {
                    'cap_limit_date': "Date",
                    'transaction_amount': "Total Transaction Amount",
                    'transaction_count': "Total Transaction Count"
                };                
                
                html += `
                    <div class="card" style="">
                        <div class="card-header">
                            <i class="fa fa-align-justify"></i>
                            <strong>Upcoming Revenue Sharing</strong>
                        </div>
                        <div class="card-body">
                            <div>
                                <p class="text-center font-weight-bold" style="margin-bottom: 5px;">Cap Limit :  ${upcoming_revenue_relationship['cap_limit']}</p>
                                ${upcoming_revenue_relationship['cap_limit_type'] != 'cap_limit_date' ? `<p class="text-center font-weight-bold" style="margin-bottom: 5px;">Consumed Cap Limit :  ${resp.result.data['consumed_cap_limit']}</p>` : ""}
                                <p class="text-center small text-muted">Cap Limit is based on ${cap_limit_type_html_sub_string_mapping[upcoming_revenue_relationship['cap_limit_type']]}</p>
                            </div>
                            <div id="upcoming_revenue_sharing">
                                ${temp_upcoming_html}
                            </div>
                        </div>
                    </div>`;
            } 
        } else {
            html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">${resp.msg}</div>
                </div>`;
        }
        $('#tab_client_revenue_relationship').html(html);
    });
}

function addNewClient() {
    let form_handle = $('#new_clients_detail_modal form');
    // Check password match
    if (form_handle.find('input[name="re_type_password"]').val() !== form_handle.find('input[name="password"]').val()) {
        form_handle.find('input[name="re_type_password"]')[0].setCustomValidity('Passwords does not match')
        form_handle.find(':submit').click();
        return 
    } else {
        form_handle.find('input[name="re_type_password"]')[0].setCustomValidity('')
    }
    // Form validity check in general (This check should be done after the "setCustomValidity" is reseted on "re_type_password", otherwise form will alwyas show error in case a state was set by "setCustomValidity")
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return
    }
    let input_node = $('#client_details input[name=name_domain]')[0];
    if(!changeInputBorderColorByValidatingDomain(input_node)) {
        generateAlert(false, "Enter valid domain name");
        return;
    }
    let url = `/api/v1/global_user/ajax_clients?action=add_new_client`;
    $('#new_clients_detail_modal button[name="add_client"]').prop('disabled', true);
    $.post(url, form_handle.serialize(), function(resp) {
        if(resp.status) {
            generateAlert(true, resp.msg);
            getClientsDetails();
            $("#new_clients_detail_modal").modal('hide');
        } else {
            generateAlert(false, resp.msg);
        }
        $('#new_clients_detail_modal button[name="add_client"]').prop('disabled', false);
    }).fail(function() {
        $('#new_clients_detail_modal button[name="add_client"]').prop('disabled', false);
        generateAlert(false, "Server side error");
    });
}

// ####################################################################################################


// ##################################### EVENT LISTENERS ##############################################

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        applyFilters();             // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ####################################################################################################


//################################### CHARTJS LINE-GRAPH DRAWER #######################################

function drawLineGraph(graph_ds, tab_id, tooltip_callback=false) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */

    if (GRAPH[tab_id] != null) {
        GRAPH[tab_id].destroy();                            // Destroy graph if already exist
    }

    if(!graph_ds['data'].length) {
        $(`#${tab_id} .canvasAreaWrapper`).hide();          // Hide canvas
        $(`#${tab_id} .no_data`).fadeIn();                  // Show no-data message
        return;
    }

    // Showing graph initially makes the graph animation visible
    $(`#${tab_id} .canvasAreaWrapper`).fadeIn();           // Show canvas
    $(`#${tab_id} .no_data`).hide();                       // Hide no-data message
    $(`#${tab_id} canvas`).prop('height', 300);            // Explicit height setting

    // Prepare chart
    GRAPH[tab_id] = new Chart($(`#${tab_id} canvas`), {
        responsive: true,
        type: 'line',
        data: {
            datasets: graph_ds['data']
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: graph_ds['date_format'],
                        unit: graph_ds['unit'],
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
                yAxes: graph_ds['yAxis'],
            },
            tooltips: {
                mode: 'index',                  // Show information of all datasets on hover
                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                intersect: false,
                callbacks: {
                    footer: function(tooltipItems, data) {
                        if(tooltip_callback) {
                            let idx = tooltipItems[0].index;
                            let dataset_index = tooltipItems[0].datasetIndex;
                            let recurrent_user_percent = data.datasets[dataset_index].data[idx].z;
                            return [`Percentage: ${recurrent_user_percent}%`];
                        }
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
}

// ####################################################################################################


//################################### UTILITY FUNCTIONS ###############################################


function updateGlobalVariableSalesRepresentatives() {
    let url =  '/api/v1/global_user/ajax_clients?action=get_organization_sales_representatives'
    $.get(url, function(resp) {
        if(resp.status) {
            ORGANIZATION_SALES_REPRESENTATIVE = resp.result.data;
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}

function updateGlobalVariableCustomerSuccessRepresentatives() {
    let url =  '/api/v1/global_user/ajax_clients?action=get_organization_customer_success_representatives'
    $.get(url, function(resp) {
        if(resp.status) {
            ORGANIZATION_CUSTOMER_SUCCESS_REPRESENTATIVE = resp.result.data;
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}

function applyFilters() {
    // If any filter is appliled, render graph and table data for that filter
    getClientsDetails();
}

function resetFilters() {
    $('#brand_name').val('');
    // Reset date filter
    updateDatedaterangepickerValue();
    getClientsDetails();
};

function clearDateFilter() {
    $('#date_filter').val('');
    applyFilters();
}

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};
    var brand_name = ($('#brand_name').val() || '').trim();
    if(!brand_name) {
        brand_name = null;
    }
    request_ds['brand_name'] = brand_name;
    var from_date = null, to_date = null;
    if($("#date_filter").val()) {
        var date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    request_ds['check_live_class'] = +$('#show_live_class_client').prop('checked');
    return request_ds;
}

function initializePurchasableCouponGroupsDetails() {
    // Get a general detail of by the coupongrpoups: 'coverage', 'validity', 'level_applicable'
    // Currently its not obtained with the API call: loadPurchasableCouponGroups()
    // for maximum generalization and also the fact this API calls result needs to group the data obtained by activation key-groups
    let url = "/api/v1/global_user/ajax_clients?action=get_purchasable_coupon_groups_details";
    $.getJSON(url, function(resp) {
        // Update global variable for later re-use
        $.each(resp.result.data, function(_, cg) {
            // If id is not present create an array
            if(!(cg['id'] in PURCHASABLE_COUPON_GROUP_DETAILS)) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']] = {
                    'coverage': [],
                    'validity': cg['validity'],
                    'level_applicable': cg['level_applicable']
                }
            }
            // Either "exam_name" or "section_name" can be present, not both
            if(cg['exam_name']) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['exam_name']);
            } else {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['section_name']);
            }
        });
    });
}

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
        startDate: moment().subtract(365, 'days'),
        endDate: moment(),
        ranges: {
           'Today': [moment(), moment()],
           'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
           'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
           'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
           'Last 7 days': [moment().subtract(6, 'days'), moment()],
           'Last 30 days': [moment().subtract(29, 'days'), moment()],
           'This Month': [moment().startOf('month'), moment().endOf('month')],
           'This Year': [moment().startOf('year'), moment().endOf('year')],
        },
        opens: 'right',
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        }
    });
}

function updateDatedaterangepickerValue(days=null) {
    // update daterange in daterangepicker
    if(days == null) {
        days = 365;                          // Set default date range
    }
    var start_date = moment().subtract(days, 'days');
    var end_date = moment();
    $("#date_filter").data('daterangepicker').setStartDate(start_date);
    $("#date_filter").data('daterangepicker').setEndDate(end_date);
}

function getCurrentClientId() {
    return $('#tab_deatils input[name="client_id"]').val();
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}

function showFormattedDate(date, date_in_utc = true) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    if(date_in_utc) {
        date = getStandardDate(date);
    }
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    date = getStandardDate(date);
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    let unit_val = 0;
    if(Math.abs(difference_ms) < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${Math.abs(unit_val)} second${Math.abs(unit_val) > 1 ? 's':''} ${unit_val > 0 ? 'ago':'left'}`;
    } else if(Math.abs(difference_ms) < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${Math.abs(unit_val)} minute${Math.abs(unit_val) > 1 ? 's':''} ${unit_val > 0 ? 'ago':'left'}`;
    } else if(Math.abs(difference_ms) < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${Math.abs(unit_val)} hour${Math.abs(unit_val) > 1 ? 's':''} ${unit_val > 0 ? 'ago':'left'}`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${Math.abs(unit_val)} day${Math.abs(unit_val) > 1 ? 's':''} ${unit_val > 0 ? 'ago':'left'}`;
    }
}

function pagination(current, last) {
    // pagination system with dot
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

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
} 

function enableClientTplus2(id, pay_label) {
    if (!confirm(`All other payment methods except ${pay_label.split(' ')[0].toLowerCase()} will be disabled on T+2 activation.`)) {
        return;
    }

    let data = {};
    let acc_id = $('#account_id').val();
    let ask_percentage = parseInt($('#ask_percentage_value').val());
    let select_revenue_model = $('#select_revenue_model').val();
    let allow_cap_limit = $('#allow_cap_limit').prop("checked");
    let ask_percentage_for_base_price = parseInt($('#ask_percentage_value_for_base_price').val());
    let cap_limit_type = $('#select_cap_limit_type').val();
    let ask_cap_limit = cap_limit_type === "cap_limit_date" ? $('#ask_cap_limit').val() + ' 23:59:59 +0530' : parseFloat($('#ask_cap_limit').val());
    
    if (allow_cap_limit && !ask_cap_limit) {
        generateAlert(false, 'Please enter valid Cap Limit Value');
        return;
    }

    if (select_revenue_model === "empty") {
        generateAlert(false, 'Please enter valid Revenue Model');
        return;
    }

    if (ask_percentage_for_base_price < 0 || ask_percentage_for_base_price > 100 ) {
        generateAlert(false, 'Please enter valid percentage sharing for Base price');
        return;
    }

    if (ask_percentage < 0 || ask_percentage > 100 ) {
        generateAlert(false, 'Please enter valid percentage sharing');
        return;
    }

    if ((pay_label === 'Razorpay Client ID' && (acc_id.substring(0,4) !== 'acc_' || acc_id.length !== 18)) || (pay_label === 'Stripe Account ID' && (acc_id.substring(0,5) !== 'acct_' || acc_id.length !== 21))) {
        generateAlert(false, 'Please enter a valid account Id');
        return; 
    }

    data = {
        'client_id' : parseInt(id) ,
        'revenue_model' : select_revenue_model,
        'ask_percentage_value' : ask_percentage,
        'account_id' : acc_id,
        'allow_cap_limit' : allow_cap_limit,
        'ask_cap_limit' : ask_cap_limit,
        'ask_percentage_for_base_price' : ask_percentage_for_base_price,
        'cap_limit_type' : cap_limit_type
        }
    
    let url = `/api/v1/global_user/ajax_clients?action=enable_client_t_plus_2`;
    $.post(url, JSON.stringify(data), function(resp) {
        if(resp.status) {
                generateAlert(true, 'Successfully added revenue relationship');
                $("#close_tplus2_modal").trigger("click");
                getClientsDetails();
            } else {
                generateAlert(false, resp.msg);
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
}

function isDomainNameValid(domain_name) {
    let dot_present = domain_name.includes('.');
    /* 
    This regex restricts http/https followed by www. and special characters except dot character.Only in between of domain name dot is allowed.
    Reference link for regex upto www\. part -> "https://stackoverflow.com/questions/18568244/url-validation-regex-url-just-valid-with-http" and rest part of regex is restricting special charcters. 
    */
    let regex  = /(?:http(s)?\:\/\/|\.$|^\.|\.\.|[!@#$%^&*()_+|~=`{}\[\]:";'<>?,\/,\\])/i;
    let domain_name_validity = !regex.test(domain_name) && dot_present;
    return domain_name_validity;
}

function changeInputBorderColorByValidatingDomain(input_node) {
    let domain_name = $(input_node).val();
    if(isDomainNameValid(domain_name)) {
        $(input_node).css('border-color', 'green');
        return true;
    } else {
        $(input_node).css('border-color', 'red');
        return false;
    }
}

function changeToLower(elem) {
    $(elem).val($(elem).val().toLowerCase());
}

function restrictE(event) {
    if (event.key === 'e' || event.key === 'E') {
        event.preventDefault();
    }
}

function validateInput(event) {
    const inputElement = event.target;
    let value = parseFloat(inputElement.value);
    if (isNaN(value) || value < 0) {
        inputElement.value = "";
    }
}

function showDomainMigrationModal(client_id, client_name, current_domain_name) {
    let html = `
            <div class="modal-header">
                <h5 class="modal-title text-center">Domain Migration for ${client_name}</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="container" style="text-align:left;">
                    <div class="row mb-2">
                        <div class="col-md-5" style="margin: auto 0;">
                            <strong>Current Domain</strong>
                        </div>
                        <div class="col-md-7">
                            <input class="form-control" type="text" value="${current_domain_name}" readonly />
                        </div>
                    </div>
                    <div class="row mb-2">
                        <div class="col-md-5" style="margin: auto 0;">
                            <strong>New Domain</strong>
                        </div>
                        <div class="col-md-7">
                            <input class="form-control" type="text" name="new_domain" />
                            <div class="small text-muted">Make sure to not add "http" or "www" in domain. Example: <code>tests.example.com</code></div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-primary" onclick="migrateDomain(this, ${client_id});">Submit</button>
                <button type="button" id="close_dom_migration_modal_btn" class="btn btn-secondary" data-dismiss="modal" aria-label="Close">Close</button>
            </div>`;
    $('#enableTPlus2 .modal-content').html(html);
    $('#enableTPlus2').modal(); 
}

function migrateDomain(btn_node, client_id) {
    let input_node = $('input[name=new_domain]');
    $(btn_node).attr('disabled', true);
    if(!changeInputBorderColorByValidatingDomain(input_node)) {
        generateAlert(false, "Enter valid domain name");
        return;
    }
    let url = `/api/v1/global_user/ajax_clients?action=add_new_client`;
    let data = {
        'is_domain_migration': true,
        'name_domain': input_node.val(),
        'client_id': client_id
    }
    $.post(url, data, function(resp) {
        generateAlert(resp.status, resp.msg);
        if (resp.status) {
            $("#close_dom_migration_modal_btn").trigger("click");
        } else {
            $(btn_node).attr('disabled', false);
        }
    }).fail(function() {
        $(btn_node).attr('disabled', false);
        generateAlert(false, "Server side error");
    });
}

function saveToggleDulicateVideoCourseFeatureChanges(btn) {
    if (confirm("Do you want to delete all duplicated EduGorilla video courses for the client?")) {
        $('#toggle_duplicate_video_courses button').prop("disabled", true);
        updateSelectedCoursesForDuplicate(btn, true);
    } else {
        $('#update_duplicated_video_courses input').prop('disabled', false);
        $('#update_duplicated_video_courses input').prop('checked', !$('#update_duplicated_video_courses input').prop('checked'));
        $('#update_duplicated_video_courses button.open_duplicate_video_course_modal').show();
        $('#toggle_duplicate_video_courses').hide();
    }
}

function toggleDulicateVideoCourseFeature(btn) {
    if (btn.checked) {
        openSelectDuplicatedCoursesModal();
    } else {
        $(btn).prop('disabled', true);
        $('#update_duplicated_video_courses button.open_duplicate_video_course_modal').hide();
        $('#toggle_duplicate_video_courses').show();
    }
}

function toggleDulicateELibrariesFeature(btn) {
    if (btn.checked) {
        openSelectDuplicatedCoursesModal('e_library');
    } else {
        $(btn).prop('disabled', true);
        $('#update_duplicated_e_libraries button.open_duplicate_e_library_modal').hide();
        $('#toggle_duplicate_e_libraries').show();
    }
}

function saveToggleDulicateELibraryFeatureChanges(btn) {
    if (confirm("Do you want to delete all duplicated EduGorilla E-Libraries for the client?")) {
        $('#toggle_duplicate_e_libraries button').prop("disabled", true);
        updateSelectedCoursesForDuplicate(btn, true, 'e_library');
    } else {
        $('#update_duplicated_e_libraries input').prop('disabled', false);
        $('#update_duplicated_e_libraries input').prop('checked', !$('#update_duplicated_e_libraries input').prop('checked'));
        $('#update_duplicated_e_libraries button.open_duplicate_e_library_modal').show();
        $('#toggle_duplicate_e_libraries').hide();
    }
}

function checkAlreadySelectedCourses(selected_duplicated_courses) {
    document.querySelectorAll(`#dynamic_duplicated_courses_data input[type="checkbox"]`).forEach(checkbox => {
        if (checkbox.value) {
            let intergar_value = parseInt(checkbox.value);
            if (selected_duplicated_courses.includes(intergar_value)) {
                checkbox.checked = true;
                let target = $(checkbox).data('target');
                $(target).parent().find('.form-check-input').prop('checked', true);
                $(target).parents('.form-check').each(function() {
                    $(this).find('.form-check-input:eq(0)').prop('checked', true);
                });
            }
        }
    });
    // Update selected course count
    $(`#duplicate_course_selected_count`).html(getSelectedCourseCount());
}

function openSelectDuplicatedCoursesModal(course_type = null) {
    let url = `/api/v1/global_user/ajax_clients?action=get_courses_data_for_duplicate`;
    let request_ds = {
        'client_id': getCurrentClientId()
    };
    if (course_type) {
        request_ds['course_type'] = course_type;
    }

    // AJAX request to fetch data
    $.post(url, request_ds, function(resp) {
        if (resp.status) {
            let data = resp.result.data;
            let data_length = Object.keys(data.edugorilla_courses).length
            if (data_length > 0) {
                // Update Video course data in modal
                createCourseSelectOptions(data.edugorilla_courses, document.getElementById('dynamic_duplicated_courses_data'), course_type);
                $('#duplicate_course_selected_count').html('0');      // Reset select counter
                $('#duplicate_course_selected_count').parent().parent().show();
                if (data.client_duplicated_courses) {
                    // Checke already duplicated courses of the client.
                    checkAlreadySelectedCourses(data.client_duplicated_courses);
                }
                $('#duplicate_course_modal_footer').show();
                // Toggle collapse on checkbox change
                $('.form-check-input').on('change', function() {
                    UpdateDuplicateCourseCheckbox(this, course_type);
                });
            } else {
                $('#duplicate_course_modal_footer').hide();
                $('#duplicate_course_selected_count').parent().parent().hide();
                $('#dynamic_duplicated_courses_data').html(
                    `<div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted"><br>No ${course_type ? 'E-Library' : 'Video Course'} Available. <br>Please Subscribe the relevant L2 to duplicate ${course_type ? 'E-Library' : 'Video Course'}.<br><br></div>
                    </div>`
                );
            }
            $('#duplicate_courses_modal button.close').attr('onclick', `resetDuplicateCourseModal(${false}, '${course_type}')`);
            $('#duplicate_course_modal_footer button').attr('onclick', `updateSelectedCoursesForDuplicate(this, ${false}, '${course_type}')`);
            $('#duplicate_courses_modal span.duplicate_course_name').html(course_type ? 'E-Libraries' : 'Video Courses');
            $('#clients_detail_modal').toggle('modal');
            $('#duplicate_courses_modal').modal('show');
        } else {
            alert(resp.msg);
            // Reset checkbox if edit button is not visible
            if (course_type) {
                if (!$('#update_duplicated_e_libraries button.open_duplicate_e_library_modal').is(":visible")) {
                    $('#update_duplicated_e_libraries input').prop('checked', !$('#update_duplicated_e_libraries input').prop('checked'));
                }
            } else {
                if (!$('#update_duplicated_video_courses button.open_duplicate_video_course_modal').is(":visible")) {
                    $('#update_duplicated_video_courses input').prop('checked', !$('#update_duplicated_video_courses input').prop('checked'));
                }
            }
        }
    }).fail(function() {
        alert("Something went wrong");
        // Reset checkbox if edit button is not visible
        if (course_type) {
            if (!$('#update_duplicated_e_libraries button.open_duplicate_e_library_modal').is(":visible")) {
                $('#update_duplicated_e_libraries input').prop('checked', !$('#update_duplicated_e_libraries input').prop('checked'));
            }
        } else {
            if (!$('#update_duplicated_video_courses button.open_duplicate_video_course_modal').is(":visible")) {
                $('#update_duplicated_video_courses input').prop('checked', !$('#update_duplicated_video_courses input').prop('checked'));
            }
        }
    })
        
}

function resetDuplicateCourseModal(no_reset_checkbox = false, course_type = null) {
    course_type = course_type === 'null' ? null : course_type;
    // Prevent background scroll
    $('body').css('overflow', 'hidden');
    // Allow Modal Scroll on overflow
    $('#clients_detail_modal').css('overflow', 'auto');
    if (no_reset_checkbox) {
        $('#duplicate_courses_modal').modal('hide');
        if (course_type) {
            $('#update_duplicated_e_libraries button.open_duplicate_e_library_modal').show();
        } else {
            $('#update_duplicated_video_courses button.open_duplicate_video_course_modal').show();
        }
    }
    $('#clients_detail_modal').toggle('modal');
    // Reset checkbox if edit button is not visible
    if (course_type) {
        if (!$('#update_duplicated_e_libraries button.open_duplicate_e_library_modal').is(":visible")) {
            $('#update_duplicated_e_libraries input').prop('checked', !$('#update_duplicated_e_libraries input').prop('checked'));
        }
    } else {
        if (!$('#update_duplicated_video_courses button.open_duplicate_video_course_modal').is(":visible")) {
            $('#update_duplicated_video_courses input').prop('checked', !$('#update_duplicated_video_courses input').prop('checked'));
        }
    }
    // Clear Video courses content on close
    $('#dynamic_duplicated_courses_data').html('');
}

function getSelectedCourseCount() {
    let course_count = 0
    document.querySelectorAll(`#dynamic_duplicated_courses_data input[type="checkbox"]`).forEach(checkbox => {
        if (checkbox.checked && checkbox.value) {
            let intergar_value = parseInt(checkbox.value);
            if (intergar_value) {
                course_count++;
            }
        }
    });
    return course_count;
}

function UpdateDuplicateCourseCheckbox(selected_checkbox, course_type) {
    function updateNextSingleCheck(element) {
        let node = $(element).parent().parent().parent();
        if(!node.children().find('input:checked').length && !node.find('#dynamic_duplicated_courses_data').length) {
            let checked_node = node.find('input:checked');
            checked_node.prop('checked', false);
            updateNextSingleCheck(checked_node);
        }
    }
    if (!$(selected_checkbox).prop('checked')) {
        $(selected_checkbox).parent().find('.form-check-input').each(function() {
            $(this).prop('checked', false);
        });
        updateNextSingleCheck(selected_checkbox);
        // Update selected video course count
        $('#duplicate_course_selected_count').html(getSelectedCourseCount());
    } else {
        let target = $(selected_checkbox).data('target');
        $(target).parent().find('.form-check-input').prop('checked', true);
        $(target).parents('.form-check').each(function() {
            $(this).find('.form-check-input:eq(0)').prop('checked', true);
        });
        // Update selected video course count
        $('#duplicate_course_selected_count').html(getSelectedCourseCount());
    }
}

// Function to create nested checkboxes
function createCourseSelectOptions(data, parentElement, course_type) {
    Object.keys(data).forEach(key => {
        const outerDiv = document.createElement('div');
        outerDiv.classList.add('form-check');

        const outerCheckbox = document.createElement('input');
        outerCheckbox.setAttribute('type', 'checkbox');
        outerCheckbox.classList.add('form-check-input');
        outerCheckbox.id = (Math.random() + 1).toString(36).substring(2);       // Create random character unique id
        outerCheckbox.setAttribute('data-target', `#${outerCheckbox.id}`);
        if (data[key] && typeof data[key] !== 'object') {
            outerCheckbox.setAttribute('value', data[key]);
        } else {
            outerCheckbox.setAttribute('value', "");
        }
        outerCheckbox.name = key.toLowerCase().replace(/\s+/g, '');
        outerDiv.appendChild(outerCheckbox);

        const outerLabel = document.createElement('label');
        outerLabel.classList.add('form-check-label');
        outerLabel.setAttribute('for', outerCheckbox.id);
        if (data[key] && typeof data[key] !== 'object') {
            outerLabel.innerHTML = `<i class="nav-icon fa ${course_type ? 'fa-book' : 'fa-video-camera'}"></i> ${key}`;
        } else {
            outerLabel.innerHTML = key;
        }
        outerDiv.appendChild(outerLabel);

        if (typeof data[key] === 'object' && !Array.isArray(data[key])) {
            const innerDiv = document.createElement('div');
            innerDiv.id = `${outerCheckbox.id}`;
            createCourseSelectOptions(data[key], innerDiv, course_type);
            outerDiv.appendChild(innerDiv);
        }

        parentElement.appendChild(outerDiv);
    });
}

function updateSelectedCoursesForDuplicate(btn, delete_all = false, course_type = null) {
    let duplicate_course_ids = []
    course_type = course_type === 'null' ? null : course_type
    if (!delete_all) {
        document.querySelectorAll('#dynamic_duplicated_courses_data input[type="checkbox"]').forEach(checkbox => {
            if (checkbox.checked && checkbox.value) {
                let intergar_value = parseInt(checkbox.value);
                if (intergar_value) {
                    duplicate_course_ids.push(intergar_value);
                }
            }
        });
        if (duplicate_course_ids.length === 0) {
            return alert(`Please select atleast 1 ${course_type ? 'E-Library' : 'video course'} to duplicate.`);
        }
    }
    // Disable duplicate video course button
    $(btn).prop('disabled', true);
    let url = `/api/v1/global_user/ajax_clients?action=${course_type ? 'update_e_library_data_for_duplicate' : 'update_video_courses_data_for_duplicate'}`;
    let request_ds = {
        'client_id': getCurrentClientId(),
        'duplicate_course_ids': JSON.stringify(duplicate_course_ids)
    };
    $.post(url, request_ds, function(resp) {
        if (resp.status) {
            if (delete_all) {
                generateAlert(true, `All EduGorilla ${course_type ? 'E-Libraries' : 'video courses'} have been successfully deleted for the client.`);
                $(`#${course_type ? 'toggle_duplicate_e_libraries' : 'toggle_duplicate_video_courses'}`).hide();
            } else {
                generateAlert(true, `Duplicate ${course_type ? 'E-Libraries' : 'video courses'} updated successfully.`);
                // Close duplicate course modal
                resetDuplicateCourseModal(true, course_type);
            }
        } else {
            alert(resp.msg);
            // Reset duplicate checkbox on fail
            if (delete_all) {
                $(`#${course_type ? 'update_duplicated_e_libraries' : 'update_duplicated_video_courses'} input`).prop('checked', true);
                $(`#${course_type ? 'toggle_duplicate_e_libraries' : 'toggle_duplicate_video_courses'}`).hide();
                $(`#${course_type ? 'update_duplicated_e_libraries' : 'update_duplicated_video_courses'} button.${course_type ? 'open_duplicate_e_library_modal' : 'open_duplicate_video_course_modal'}`).show();
            }
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
        // Reset duplicate checkbox on fail
        if (delete_all) {
            $(`#${course_type ? 'update_duplicated_e_libraries' : 'update_duplicated_video_courses'} input`).prop('checked', true);
            $(`#${course_type ? 'toggle_duplicate_e_libraries' : 'toggle_duplicate_video_courses'}`).hide();
            $(`#${course_type ? 'update_duplicated_e_libraries' : 'update_duplicated_video_courses'} button.${course_type ? 'open_duplicate_e_library_modal' : 'open_duplicate_video_course_modal'}`).show();
        }
    }).always(function() {
        // Enable duplicate video course button
        $(btn).prop('disabled', false);
        $(`#${course_type ? 'toggle_duplicate_e_libraries' : 'toggle_duplicate_video_courses'} button`).prop("disabled", false);
        $(`#${course_type ? 'update_duplicated_e_libraries' : 'update_duplicated_video_courses'} input`).prop('disabled', false);
    });
}
// Allow auto scroll on close client modal.
$('#clients_detail_modal').on('hide.bs.modal', function () {
    $('body').css('overflow', 'auto');
    $('#live_class_form').next().remove();
});
// Allow auto open client modal on close delete modal.
$('#delete_allotted_activation_keys').on('hide.bs.modal', function () {
    // Prevent background scroll
    $('body').css('overflow', 'hidden');
    // Allow Modal Scroll on overflow
    $('#clients_detail_modal').css('overflow', 'auto');
    $('#clients_detail_modal').toggle('modal');
});

function configureSSL(btn_node) {
    let url = `/api/v1/global_user/ajax_clients?action=add_new_client`;
    let data = {
        'only_configure_ssl': true,
        'client_id': getCurrentClientId()
    }
    $(btn_node).prop('disabled', true);
    $.post(url, data, function(resp) {
        if(resp.status) {
            generateAlert(true, resp.msg);
        } 
        else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    }).always(function() {
        $(btn_node).prop('disabled', false);
    });
}

function disableThemeHomepage(btn, no_of_theme, is_editor_available){
    let confirmation = "";
    let select_option = JSON.parse($("#disabletemplates").val());
    if(select_option[1] == 9 || (no_of_theme == 1 && is_editor_available == 1 && select_option[1] != 8)){
       confirmation += "Deleting it will disable the Live Editor, though you can enable it again later.";
    }
    if(confirm(`Are you sure you want to delete this ${select_option[1] == 8 ? "live editor": "theme"}?\n${confirmation}`)){
        let url = `/api/v1/global_user/ajax_clients?action=disable_selected_theme`;
        let data = {
            'theme': select_option[0],
            'client_id': parseInt(getCurrentClientId()),
            'transaction_type': select_option[1],
        }
        $(btn).prop('disabled', true);
        $.post(url, data, function(resp) {
            if(resp.status) {
                generateAlert(true, resp.msg);
                let url = `/api/v1/global_user/ajax_clients?action=client_detail&client_id=${parseInt(getCurrentClientId())}`;
                $.getJSON(url, function(resp) {
                    if(resp.status) {
                        let json_data = resp.result.data;
                        createTemplatePreviewUI(json_data);
                    }
                });
            } 
            else {
                generateAlert(false, resp.msg);
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        }).always(function() {
            $(btn).prop('disabled', false);
        });
    }
}

function disableOptionTheme(){
    if($("#disable_option").prop("checked")){
        $("#disable_option_container").removeClass("d-none").addClass("d-flex").show();
    }
    else{
        $("#disable_option_container").removeClass("d-flex").addClass("d-none").hide(); 
    }
}
// ####################################################################################################