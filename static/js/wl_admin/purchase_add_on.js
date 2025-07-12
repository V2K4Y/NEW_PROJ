window.onload = init();
function init() {
    let add_ons = {
        add_ons_cards_data: [
            {
                "title": "Current Affairs & Daily News",
                "current_price": "₹6,999/-",
                "actual_price": "₹10,000/-",
                "description": "Stay informed with updated global events essential for all government exams.",
                "image": "current_affairs.svg",
                "key_name": "ft_show_news_and_current_affairs",
                "add_on_type": 16
            },
            {
                "title": "Daily Quizzes",
                "current_price": "₹6,999/-",
                "actual_price": "₹10,000/-",
                "description": "Engage students with brain-teasing quizzes to enhance their knowledge and skills.",
                "image": "quiz.svg",
                "key_name": "ft_show_quizes",
                "add_on_type": 16
            },
            {
                "title": "Discount Coupon Creation",
                "current_price": "₹6,999/-",
                "actual_price": "₹10,000/-",
                "description": "Design personalized coupons to offer exclusive discounts to your students.",
                "image": "discount_coupn.svg",
                "key_name": "ft_allow_coupon_menu",
                "add_on_type": 16
            },
            {
                "title": "Classroom Assistance",
                "current_price": "₹14,999/-",
                "actual_price": "₹20,000/-",
                "description": "Boost teaching efficiency and engagement with real-time support tools.",
                "image": "class_room_assistance.svg",
                "key_name": "ft_allow_clap",
                "add_on_type": 16
            },
            {
                "title": "Dynamic Test Creation",
                "current_price": "₹6,999/-",
                "actual_price": "₹10,000/-",
                "description": "Generate new tests instantly in real-time from your website, enhancing efficiency and adaptability.",
                "image": "dynamic_test_creationn.svg",
                "key_name": "ft_dynamic_test_creation",
                "add_on_type": 16
            },
            {
                "title": "Advanced Exam Page Customization",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Customize exam pages and branding to add articles, optimize for SEO, and tailor to your requirements.",
                "image": "advanced_exam_page_customization.svg",
                "key_name": "ft_allow_l2_single",
                "add_on_type": 16
            },
            {
                "title": "Exam Menu",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Enhance student experience with a detailed overview of all exams for seamless navigation.",
                "image": "exam_menu.svg",
                "key_name": "show_exam_menu",
                "add_on_type": 16
            },
            {
                "title": "Customize Extra Pages (HTML pages)",
                "current_price": "₹9,999/-",
                "actual_price": "₹15,000/-",
                "description": "Tailor your platform to suit your unique needs by easily creating new pages as necessary.",
                "image": "customize_extra_page.svg",
                "key_name": "ft_allow_customize_extra_pages",
                "add_on_type": 16
            },
            {
                "title": "New Exam / Course Category",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Easily generate new exam or course category and incorporate limitless exams and sub-categories within each, facilitating thorough organization and customization.",
                "image": "new_exam_category.svg",
                "key_name": "ft_allow_online_tests",
                "add_on_type": 16
            },
            {
                "title": "Refer & Earn",
                "current_price": "₹9,999/-",
                "actual_price": "₹12,000/-",
                "description": "Build a supportive learning community by incentivizing students to invite new participants, offering referral discounts and rewards for both.",
                "image": "refer_earn.svg",
                "key_name": "ft_refer_and_earn",
                "add_on_type": 16
            },
            {
                "title": "Vertical View of Exam",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Enhance your Explore Exam Style with a vertical view, offering a refreshing and intuitive way to navigate through exams.",
                "image": "vertical_view_exam.svg",
                "key_name": "ft_homepage_exam_vertical_data",
                "add_on_type": 16
            },
            {
                "title": "Sign Up Form Customization",
                "current_price": "₹9,999/-",
                "actual_price": "₹14,000/-",
                "description": "Customize sign-up forms with input fields that align with your business needs, ensuring precise data collection.",
                "image": "sign_up_form_customiozation.svg",
                "key_name": "ft_allow_signup_customisation",
                "add_on_type": 4
            },
            {
                "title": "App Theme Customization",
                "current_price": "₹9,999/-",
                "actual_price": "₹15,000/-",
                "description": "Boost learning effectiveness with a personalized app interface, tailored to your unique style and needs.",
                "image": "app_theme_customization.svg",
                "key_name": "ft_allow_app_theme_customisation",
                "add_on_type": 3
            },
            {
                "title": "SMS Service Provider",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Enable real-time updates and educational connectivity with students through SMS.",
                "image": "sms_service_provider.svg",
                "key_name": "ft_allow_sms_provider",
                "add_on_type": 16
            },
            {
                "title": "Basic Proctoring",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Monitor online tests to prevent cheating, ensuring fair assessment and academic integrity.",
                "image": "basic_proctoring.svg",
                "key_name": "ft_test_security_mechanisms",
                "add_on_type": 16
            },
            {
                "title": "SSO (Single Sign On)",
                "current_price": "₹9,999/-",
                "actual_price": "₹14,000/-",
                "description": "Login using various apps like Facebook, Google, and Apple Login, simplifying the login process and reducing steps.",
                "image": "singel_sign_in_on.svg",
                "key_name": "ft_allow_sso",
                "add_on_type": 16
            },
            {
                "title": "Exam Calendar",
                "current_price": "₹9,999/-",
                "actual_price": "₹14,000/-",
                "description": "Keep track of upcoming exams with an organized and easy-to-access calendar feature.",
                "image": "exam_calender.svg",
                "key_name": "ft_exam_calendar",
                "add_on_type": 16
            },
            {
                "title": "Bulk Sign Up",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Streamline the registration process by enabling multiple users to sign up simultaneously in a single operation.",
                "image": "bulk_sign_up.svg",
                "key_name": "ft_allow_bulk_signup",
                "add_on_type": 16
            },
            {
                "title": "Certificate Generation",
                "current_price": "₹4,999/-",
                "actual_price": "₹8,000/-",
                "description": "Award certifications to validate and recognize your students' achievements and skills.",
                "image": "certificate_generation.svg",
                "key_name": "ft_allow_certificate_generation",
                "add_on_type": 13
            },
            {
                "title": "Academic Assistant",
                "current_price": "₹4,999/-",
                "actual_price": "₹7,999/-",
                "description": "An Academic Assistant is a text and image input-based tool designed to support students, teachers, and researchers in academic tasks.",
                "image": "chat_gpt_icon.svg",
                "key_name": "ft_allow_chatgpt",
                "add_on_type": 18
            }
        ],
        reserved_add_ons_cards_data: [
            {
                "title": "Ultimate Marketing Kit",
                "current_price": "₹14,999/-",
                "actual_price": "₹20,000/-",
                "description": "Boost your marketing efforts with our comprehensive kit including graphic bundles, courses, resource files, and tools.",
                "image": "unlimited_marketing_kit.svg",
                "key_name": "ft_allow_DIY_kit",
                "add_on_type": 16
            }
        ]
    };
    var url = "/wl_admin/purchase_add_on?action=get_enabled_features";
    // Aggregate DS
    $.get(url, function(resp) {
        let essential_addon_html = "";
        $.each(add_ons.add_ons_cards_data, (idx, value) => {
            essential_addon_html += `
                <div class="col-lg-3 col-md-4 col-6 d-flex">
                    <div class="card border-light rounded p-3 d-flex flex-column w-100 shadow">
                        <div class="d-flex align-items-center mb-3">
                            <img src="/static/images/addon_assets/${value.image}" alt="Category Icon" height="50">
                            <div class="ml-3">
                                <h5 class="card-title mb-0">${value.title}</h5>
                                <div class="price text-success">${value.current_price}</div>
                                <div class="original-price" style="text-decoration: line-through;">${value.actual_price}</div>
                                <input class="d-none" value="${value.key_name}">
                            </div>
                        </div>
                        <p class="card-text">${value.description}</p>
                        <input class="d-none" value="${value.key_name}">
                        <button onclick="paymentHandler('${value.add_on_type}', '${value.current_price}', '${value.key_name}')" class="btn ${resp.result.data.includes(value.key_name) ? 'btn-success disable_pointer_events': 'btn-primary'} mt-auto">${resp.result.data.includes(value.key_name) ? '<i class="fa fa-check" aria-hidden="true"></i> Purchased': 'Buy Now'}</button>
                    </div>
                </div>
            `;
        });
        $('#essential_add_ons_body').html(essential_addon_html);
        let reserved_addon_html = "";
        $.each(add_ons.reserved_add_ons_cards_data, (idx, value) => {
            reserved_addon_html += `
                <div class="col-lg-3 col-md-4 col-6 d-flex">
                    <div class="card border-light rounded p-3 d-flex flex-column w-100 shadow">
                        <div class="d-flex align-items-center mb-3">
                            <img src="/static/images/addon_assets/${value.image}" alt="Category Icon" height="50">
                            <div class="ml-3">
                                <h5 class="card-title mb-0">${value.title}</h5>
                                <div class="price text-success">${value.current_price}</div>
                                <div class="original-price" style="text-decoration: line-through;">${value.actual_price}</div>
                            </div>
                        </div>
                        <p class="card-text">${value.description}</p>
                        <input class="d-none" value="${value.key_name}">
                        <button onclick="paymentHandler('${value.add_on_type}', '${value.current_price}', '${value.key_name}')" class="btn ${resp.result.data.includes(value.key_name) ? 'btn-success disable_pointer_events': 'btn-primary'} mt-auto">${resp.result.data.includes(value.key_name) ? '<i class="fa fa-check" aria-hidden="true"></i> Purchased': 'Buy Now'}</button>
                    </div>
                </div>
            `;
        });
        $('#reserved_add_ons_body').html(reserved_addon_html);
        let q_args = new URLSearchParams(window.location.search);
        if (q_args.get('purchase') === 'sms_service_provider') {
            // Click on the purchase SMS service provider button explixitly
            $('input[value="ft_allow_sms_provider"]').siblings('button').trigger('click');
        }
    });
}


function paymentHandler(add_on, amount, feature_key) {
    let url = '/wl_admin/purchase_add_on?action=add_on_purchase_payment_handler';
    $("#signupLoadingPayment").show();
    let formData = {
        'add_on': parseInt(add_on),
        'amount': amount.replace(/[^\d]/g, ''),
        'gateway_type': 'razor'                 // As documented in api.py as well, even for zero payment gateway should be razor
    }
    $.post(url, formData).done(function(resp) {
        if(resp.status) {
            $("#signupLoadingPayment").hide();
            var data = resp.result.data;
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
                'handler': function(response) {
                    razorpay_response(response, feature_key);
                }
            }
            var rzp1 = new Razorpay(options);
            rzp1.open();
        } else {
            alert("Error in razorpay pre-payment response");
        }
    }).fail(function() {
        alert("Error in razorpay pre-payment request");
    }).always(() => {
        $('#template_2_btn').addClass('active focus');
        $('#ajax_loading_base').hide();
    });
}


function razorpay_response(result, feature_key) {
    $("#signupLoadingPayment").show();
    // Update backend with details received, to get it verified with razorpay server, and complete the transaction
    var url = '/wl_admin/purchase_add_on?action=add_on_purchase_payment_success';
    var formData = {
        'order_id': result.razorpay_order_id,
        'payment_id': result.razorpay_payment_id,
        'signature': result.razorpay_signature,
        'feature': feature_key,
        'feature_current_status': 0
    }
    $.post(url, formData).done(function(resp) {
        if(resp.status) {
            $("#signupLoadingPayment").hide();
            $(`input[value=${feature_key}]`).next().addClass('btn-success disable_pointer_events').html('<i class="fa fa-check" aria-hidden="true"></i> Purchased');
            generateAlert(true, "Purchased Successfully. Feature will be activated in 10 minutes.");
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Error in razorpay post-payment request");
    }).always(() => {
        $("#signupLoadingPayment").hide();
    });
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