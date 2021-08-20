let PACKAGE_DETAILS = {};
let USER_DETAILS = {};

window.init = init();

function init() {
    let qurey_parameters = new URLSearchParams(window.location.search);
    let page_action = qurey_parameters.get('action');
    if (page_action == 'vle_buy_package') {
        document.title = 'Buy Package';
    }
    else if (page_action == 'vle_create_new_user') {
        document.title = 'Create New User';
    }
    let raw_package_url = qurey_parameters.get('p');
    if (raw_package_url) {
        let package_url = atob(raw_package_url);
        $("#package_url").val(package_url);
        getPackageDetails();
    }
    if (getCookie('vle_session')) {
        $('#buy_package').attr('href', `${location.origin}?ref=popular_exams`);
        $('#create_new_user').attr('target', '_blank');
    }
}

function getPackageDetails() {
    package_url = $("#package_url").val();
    let package_id = null;
    try {
        let pack_url = new URL(package_url).pathname.split('/');
        package_id = pack_url[pack_url.length - 1];
        package_id = Number(package_id);
    } catch (error) {
        return false;
    }
    if (!package_id) return false;
    $("#package_search_btn").prop('disabled', true);
    let data = {
        package_id: package_id
    };
    let url = `${location.pathname}?action=fetch_package_details`;
    $.post(url, data).done(function(response) {
        if (response.status) {
            PACKAGE_DETAILS = response.result.data;
            
            let html = '';
            if ( (Object.keys(PACKAGE_DETAILS)).length > 0) {
                html = `
                    <table border="1" style="vertical-align: middle; min-width: 100%; margin: 0 auto;">
                        <tr>
                            <th colspan="4">
                                <div>Package Details</div>
                            </th>
                        </tr>
                        <tr>
                            <th>#</th>
                            <th>Name</th>
                            <th>Price</th>
                            <th>Validity</th>
                        </tr>
                        <tr>
                            <td><input type="radio" name="selected_package_id" id="selected_package_id" value="${PACKAGE_DETAILS.id}" checked /></td>
                            <td>${PACKAGE_DETAILS.pack_name}</td>
                            <td>₹ ${PACKAGE_DETAILS.pack_price}</td>
                            <td>${PACKAGE_DETAILS.validity} days</td>
                        </tr>
                    </table>`;
            }
            else {
                html = 'Wrong package url!';
            }
            $('#package_search_result').parent().show();
            $('#package_search_result').html(html).fadeIn(200);
            $("#user_details").fadeIn(200);
            if (PACKAGE_DETAILS.pack_price) {
                let total_price_html = generateTotalPriceHTML(PACKAGE_DETAILS.pack_price);
                $('#price_details_html').html(total_price_html);
                removeCoupon();
            }
            else {
                removeCoupon();
                $('#price_details_html').html('');
                $('#price_details').hide();
            }
        }
    }).fail(function(error) {
        alert("Something went wrong!");
    }).always(function() {
        $("#package_search_btn").prop('disabled', false);
    });
    return false;
}

function getUserDetails() {
    let user_search_text = $("#user_search_text").val();
    if (!user_search_text) return false;
    $("#coupon_form").hide();
    $("#purchase_details").hide();
    $("#user_search_btn").prop('disabled', true);
    let data = {
        search_text: user_search_text
    };
    let url = `${location.pathname}?action=fetch_user_details`;
    $.post(url, data).done(function(response) {
        if (response.status) {
            USER_DETAILS = response.result.data;

            let html = '';
            if ( (Object.keys(USER_DETAILS)).length > 0) {
                html = `
                    <table border="1" style="vertical-align: middle; min-width: 100%; margin: 0 auto;">
                        <tr>
                            <th colspan="4">
                                <div>User Details</div>
                            </th>
                        </tr>
                        <tr>
                            <th>#</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Phone</th>
                        </tr>
                        <tr>
                            <td><input type="radio" name="selected_user_id" id="selected_user_id" value="${USER_DETAILS.id}" checked /></td>
                            <td>${USER_DETAILS.user_name}</td>
                            <td>${USER_DETAILS.user_email}</td>
                            <td>${USER_DETAILS.user_phone}</td>
                        </tr>
                    </table>`;
                $("#coupon_form").fadeIn(200);
                $("#purchase_details").fadeIn(200);
            }
            else {
                html = '<b>Wrong user email or phone no!</b>';
            }
            $('#user_search_result').parent().show();
            $('#user_search_result').html(html).fadeIn(200);
            let total_price_html = generateTotalPriceHTML(PACKAGE_DETAILS.pack_price);
            $('#price_details_html').html(total_price_html);
            $('#price_details').fadeIn(200);
            removeCoupon();

        }
    }).fail(function(error) {
        alert("Something went wrong!");
    }).always(function() {
        $("#user_search_btn").prop('disabled', false);
    });
    return false;
}

function initRazorpayPayment() {
    $("#purchase_package_btn").prop('disabled', true);
    let coupon_code = $("#coupon_code").val() || null;
    let url ='/payment';
    let data = {
        'pack_id': PACKAGE_DETAILS.id,
        'gateway_type': 'razor',
        'coupon_code': coupon_code,
        'allot_package_user_id': USER_DETAILS.id
    };
    $.post(url, JSON.stringify(data)).done(function(response){
        if(response.status){
            let data = response.result.data;
            var options = {
                'key': data.key,
                'amount': data.amount,
                'name': data.name,
                'description': data.description,
                'order_id': data.order_id,
                'prefill': {
                    'name': data.prefil.name,
                    'email': data.prefil.email,
                    'contact': data.prefil.phone
                },
                'notes': data.notes,
                'handler': completeRazorpayPayment
            }
            var rzp1 = new Razorpay(options);
            rzp1.open();
        }
    }).fail(function () {
        alert('Something went wrong! Please try again later!');
    }).always(function() {
        $("#purchase_package_btn").prop('disabled', false);
    });
    return false;
}

function completeRazorpayPayment(result) {
    $("#purchase_package_btn").prop('disabled', true);
    let url = '/payment/gateways/razor';
    let data = {
        'gateway_type': 'razor',
        'data':{
            'order_id': result.razorpay_order_id,
            'payment_id': result.razorpay_payment_id,
            'signature': result.razorpay_signature
        }
    };
    $.post(url, JSON.stringify(data)).done(function(response){
        if(response.status) {
            if(response.result.data.status == 1) {
                $("#package_search_btn").hide();
                $("#user_search_btn").hide();
                $("#coupon_form").hide();
                $("#purchase_details").hide();
                $("#purchase_complete").fadeIn(200);
            }
        }
    }).fail(function (error) {
        alert('Something went wrong! Please try again later!');
    }).always(function() {
        $("#purchase_package_btn").prop('disabled', false);
    });
}

function initPayment() {
    if (getCookie('vle_session')) {
        return initEdwaarPayment();
    }
    else {
        return initRazorpayPayment();
    }
}

function initEdwaarPayment() {
    $("#purchase_package_btn").prop('disabled', true);
    let url ='/payment';
    let data = {
        'pack_id': PACKAGE_DETAILS.id,
        'gateway_type': 'edwar',
        'coupon_code': PACKAGE_DETAILS.coupon_code,
        'allot_package_user_id': USER_DETAILS.id
    };
    $.post(url, JSON.stringify(data)).done(function(response){
        if(response.status){
            let data = response.result.data;
            completeEdwaarPayment(data, data.txnid);
        }
        else {
            alert(response.msg);
            $("#purchase_package_btn").prop('disabled', false);
        }
    }).fail(function () {
        alert('Something went wrong! Please try again later!');
    });
    return false;
}

function completeEdwaarPayment(data, txnid) {
    let url ='/payment/gateways/edwaar';
    $.post(url, JSON.stringify(data)).done(function(response){
        if(response.status){
            $("#package_search_btn").hide();
            $("#user_search_btn").hide();
            $("#coupon_form").hide();
            $("#purchase_details").hide();
            $("#purchase_complete").fadeIn(200);
            showPaymentScript('Edwaar', txnid);
        }
        else {
            alert(response.msg);
        }
    }).fail(function () {
        alert('Something went wrong! Please try again later!');
    }).always(function() {
        $("#purchase_package_btn").prop('disabled', false);
    });
}

function showPaymentScript(gateway_type, txnid) {
    $('#validity').html(PACKAGE_DETAILS.validity);
    $('#price').html('₹' + PACKAGE_DETAILS.pack_price);
    $('#total_price').html('₹' + PACKAGE_DETAILS.pack_price);
    $('#name').html(USER_DETAILS.user_name);
    $('#email').html(USER_DETAILS.user_email);
    $('#phone').html(USER_DETAILS.user_phone);
    $('#payment_gateway').html(gateway_type);
    $('#txnid').html(txnid);
    let today = new Date();
    let dd = String(today.getDate()).padStart(2, '0');
    let mm = String(today.getMonth() + 1).padStart(2, '0');
    let yyyy = today.getFullYear();
    today = mm + '/' + dd + '/' + yyyy;
    $('#date').html(today);
    $('.purchase_script').show();
    $('#package_purchase_html').hide();
}

function createNewUser() {
    $("#create_new_user_btn").prop('disabled', true);
    $('#create_new_user_result').html('');
    $('#create_new_user_result').parent().hide();
    $('#create_new_user_complete').hide();
    // Validate user_details
    let user_name = $('#user_name').val();
    let user_email = $('#user_email').val();
    let user_phone = $('#user_phone').val();
    let user_password = $('#user_password').val();
    if (!isFinite(user_phone) && user_phone.length != 10) {
        alert('Invalid Phone No!');
        return false;
    }
    let user_data = {
        user_name: user_name,
        user_email: user_email,
        user_phone: user_phone,
        user_password: user_password
    };
    let url = `${location.pathname}?action=create_new_user`;
    $.post(url, user_data).done(function(response, status, request) {
        if (response.status) {
            let success_msg = '✔ Successfully Created New User!',
                success_color = 'green';
            if (!request.getResponseHeader('x-signup')) {
                success_msg = 'This user is already added. Please allot the package directly.';
                success_color = 'red';
            }
            let html = `
                <table border="1" style="vertical-align: middle; min-width: 100%; margin: 0 auto;">
                    <tr>
                        <th colspan="4">
                            <div>User Details</div>
                        </th>
                    </tr>
                    <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Phone</th>
                    </tr>
                    <tr>
                        <td>${user_data.user_name}</td>
                        <td>${user_data.user_email}</td>
                        <td>${user_data.user_phone}</td>
                    </tr>
                </table>`;
            $('#create_new_user_result').html(html);
            $('#success_msg').html(success_msg);
            $('#create_new_user_result').parent().fadeIn(200);
            $('#create_new_user_complete').css('color', success_color).fadeIn();
            $('#create_new_user_form')[0].reset();
        }
        else {
            html = '<b>Failed</b>';
        }
    }).fail(function(error) {
        alert("Something went wrong!");
    }).always(function() {
        $("#create_new_user_btn").prop('disabled', false);
    });
    return false;
}

function applyCoupon() {
    let coupon_code = $('#coupon_code').val();
    let data = {
        'pack_id': PACKAGE_DETAILS.id,
        'coupon': coupon_code,
        'user_id': USER_DETAILS.id
    };
    let url = '/api/v1/couponApplyAjax';
    $("#apply_coupon_button").prop('disabled', true);
    $('#coupon_apply_success').hide();
    $.post(url, JSON.stringify(data)).done(function(response) {
        if (response.status) {
            PACKAGE_DETAILS.coupon_code = coupon_code;
            $('#coupon_apply_success').show();
            $("#coupon_code").prop('disabled', true);
            $("#apply_coupon_button").hide();
            $("#remove_coupon_button").show();
            let total_price_html = generateTotalPriceHTML(PACKAGE_DETAILS.pack_price, response.result.data.discount, coupon_code);
            $('#price_details_html').html(total_price_html);
            $('#price_details').fadeIn(200);
        }
        else {
            alert(response.msg);
        }
    }).fail(function(error) {
        alert("Something went wrong!");
    }).always(function() {
        $("#apply_coupon_button").prop('disabled', false);
        $("#remove_coupon_button").prop('disabled', false);
    });
    return false;
}

function removeCoupon() {
    PACKAGE_DETAILS.coupon_code = null;
    $('#coupon_apply_success').hide();
    $("#coupon_code").prop('disabled', false);
    $("#coupon_code").val('');
    $("#apply_coupon_button").show();
    $("#remove_coupon_button").hide();
    let total_price_html = generateTotalPriceHTML(PACKAGE_DETAILS.pack_price);
    $('#price_details_html').html(total_price_html);
    $('#price_details').fadeIn(200);
}

function toggle_password() {
    let password_node = $('#user_password');
    if (password_node.attr('type') == 'password') {
        password_node.attr('type', 'text');
    }
    else {
        password_node.attr('type', 'password');
    }
}

function generateTotalPriceHTML(package_price, coupon_discount=0, coupon_code=null) {
    let html = '';
    if (coupon_discount) {
        html += `
            <tr>
                <td>Sub Total</td>
                <td>₹ ${package_price}</td>
            </tr>
            <tr>
                <td>Coupon Discount ${coupon_code ? " (<b>" + coupon_code + "</b>)" : ""}</td>
                <td style="color:green;">- ₹ ${coupon_discount}</td>
            </tr>
        `;
        
    }
    html = `
        <table border="1" style="vertical-align: middle; min-width: 100%; margin: 0 auto;" id="total_table">
            ${html}
            <tr>
                <td>Total</td>
                <td>₹ ${package_price - coupon_discount}</td>
            </tr>
        </table>
    `;
    return html;
}

function getCookie(key) {
    let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
    return keyValue ? keyValue[2].replace(/"/g, '') : null;
}