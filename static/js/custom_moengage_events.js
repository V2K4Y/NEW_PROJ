//=================================================================== CAMPAIGN PAGE MOENGAGE EVENTS ============================================================================================================

function getSelectionsAndRating(exam_id, selection_para) {
    // The logic followed here is that we reduce the exam id to less than 1 by dividing it.
    // Then we add 4 to the number, if the final rating is less than 4.2 then we take 4.2 as rating
    random_rating = (exam_id / 10 ** exam_id.toString().length) + 4;
    let min_rating_value = 4.83;
    if(random_rating < min_rating_value) {
        random_rating = min_rating_value;
    }
    // Get ratings user count
    let rating_user_count = parseInt(random_rating * 100 + 100);
    total_selections = /((\d)+ Selections)/.exec(selection_para) != null ? Number(/((\d)+ Selections)/.exec(selection_para)[0].split(' ')[0]) : Math.round(rating_user_count * 1.5);

    return {'rating': random_rating, 'total_selections': total_selections, 'rating_user_count': rating_user_count};
}

function round2DecimalPlaces(value) {
    return Number(Math.round(value+'e2')+'e-2');
}

var CUSTOM_MOENGAGE_NAMESPACE = {
    /* Initialize name space with default function "commonAttributeUpdaterFunction" which takes argument 'is_success' to update type. This function is responsible for update DS which will be used for calling moengage events
        DS holds following common attributes data:
        {
            'type': "success",
            'custom_platform': isMobile() ? "mweb" : "web",
            'utm_source': url_param.utm_source,
            'error_msg': null,
            'selected_language': getLanguageName(),
            'campaign_name': url_param.campaign_name,
        }
    */ 
    commonAttributeUpdaterFunction: null,
    /* Initialize name space with default function "commonAttributeUpdaterPackageFunction". This function is responsible for update DS which will be used for calling moengage events
        DS holds following common attributes data:
        {
            'exam_id': url_param.exam_id,
            'exam_name': $scope.l2_name,
            'ts_pack_id': $scope.selected_package.ts_package.id,
            'ts_validity': $scope.selected_package.ts_package.id !== null ? $scope.selected_package.ts_package.pack[4] : null,
            'ts_pack_name': $scope.selected_package.ts_package.pack[0] !== null ? $scope.selected_package.ts_package.pack[0] : null,
            'book_name': $scope.selected_package.book.pack[1],
            'book_pack_id': $scope.selected_package.book.id,
            'mi_pack_id': $scope.selected_package.pi_package.id,
            'mi_pack_session': $scope.selected_package.pi_package.id !== null ? $scope.selected_package.pi_package.pack[1] : null,
            'amount': $scope.getTotalAmount(),
            'package_name': getSelectedPackageName(),
            'selection': Number($scope.selection_text.split(' ')[0]),
            'rating': $scope.rating
        }
    */ 
    commonAttributeUpdaterPackageFunction: null,

    commonAttributeL0ExamUpdaterFunction: null,

    commonAttributeL2ExamUpdaterFunction: null,

    commonAttributeQuizUpdaterFunction: null,
    // Selection and rating value to use for campaing page events attribute
    selection_rating : null
}

CUSTOM_MOENGAGE_NAMESPACE = {
    sendMoengageUserAttributes: function(name, email, phone_no, address, user_id) {
        Moengage.add_user_name(name);
        Moengage.add_email(email);
        Moengage.add_mobile(phone_no);
        Moengage.add_user_attribute("address", address);
        Moengage.add_unique_user_id(user_id);
    },
    
    moengageUserVisit: function() {
        // User has visited marketing page (event should fire when page is loaded)
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.commonAttributeUpdaterPackageFunction(), this.selection_rating);
        Moengage.track_event('on_dynamic_page', attributes_ds);
    },

    moengageBuyNow: function() {
        // User clicked on the ‘BUY_NOW’ button. 
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.commonAttributeUpdaterPackageFunction(), this.selection_rating);
        Moengage.track_event('buy_now', attributes_ds);
    },

    moengageAddToCart: function(coupon_code) {
        // It will be triggered when a user has successfully signed-in/logged-in/signed-up & he clicks on ‘buy now’ button.
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.commonAttributeUpdaterPackageFunction(), this.selection_rating);
        attributes_ds['coupon_code'] = coupon_code;
        Moengage.track_event('add_to_cart', attributes_ds);
    },

    moengagePackageOnChange: function(coupon_code) {
        // If any edits are done on the ‘add_to_cart’ screen by the user.
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.commonAttributeUpdaterPackageFunction(), this.selection_rating);
        attributes_ds['coupon_code'] = coupon_code;
        Moengage.track_event('package_change', attributes_ds);
    },

    moengagePaymentInitiation: function(coupon_code) {
        // Click on the ‘Checkout’ button. This will be marked as ‘payment_initiate’.
        // Here copy the ds object instead of reference
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.commonAttributeUpdaterPackageFunction(), this.selection_rating);
        attributes_ds['coupon_code'] = coupon_code;
        attributes_ds['payment_gateway'] = 'razorpay';
        Moengage.track_event('payment_initiate', attributes_ds);
    },

    moengagePaymentComplete: function(error_msg, coupon_code) {
        // User has completed the payment. This will be marked as ‘payement_complete’.
        // Here copy the ds object instead of reference
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(error_msg), this.commonAttributeUpdaterPackageFunction(), this.selection_rating);
        attributes_ds['coupon_code'] = coupon_code;
        attributes_ds['payment_gateway'] = 'razorpay';
        return Moengage.track_event('payment_complete', attributes_ds);
    },

    moengageCampaignUserSignedin: function(error_msg) {
        // It is triggered when user is signed in
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(error_msg));
        Moengage.track_event('signed_in', attributes_ds);
    },

    moengageUserLoginSignup: function(source, error_msg, event_type) {
        // Triggered on successful authorization from Google/Facebook.
        if (event_type === "login" || event_type === "signup") {
            let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(error_msg));
            attributes_ds['login_source'] = source;
            Moengage.track_event(event_type, attributes_ds);
        }
    },

    moengageViewExamName: function(l1_details) {
        // this.commonAttributeUpdaterFunction(), this.commonAttributeUpdaterPackageFunction(), this.selection_rating`

        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.selection_rating, this.commonAttributeL0ExamUpdaterFunction(), l1_details, this.commonAttributeL2ExamUpdaterFunction());
        Moengage.track_event('view_exam_name', attributes_ds);
    },

    moengageStartTest: function(test_details) {
        let test_details_attributes = {
			'test_id': test_details[5].split('/')[2],
			'test_name': test_details[0],
			'test_url': test_details[5],
			'test_type': test_details[9] ? 'free_test' : "paid_test"
		}
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.selection_rating, this.commonAttributeUpdaterPackageFunction(), test_details_attributes);
        Moengage.track_event('start_test', attributes_ds);
    },

    moengageReAttemptTest: function(test_details) {
        let test_details_attributes = {
			'test_id': test_details[5].split('/')[2],
			'test_name': test_details[0],
			'test_url': test_details[5],
			'test_type': test_details[9] ? 'free_test' : "paid_test"
		}
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.selection_rating, this.commonAttributeUpdaterPackageFunction(), test_details_attributes);
        Moengage.track_event('re_attempt', attributes_ds);
    },

    moengageQuizStart: function(quiz_details) {
        let quiz_details_attributes = {
			'quiz_id': quiz_details['id'],
			'quiz_name': quiz_details['name']
		}
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.commonAttributeL2ExamUpdaterFunction(), quiz_details_attributes);
        Moengage.track_event('quiz_start', attributes_ds);
    },

    moengageQuizResult: function(quiz_details) {
        let quiz_details_attributes = {
			'quiz_id': quiz_details.id,
			'quiz_name': quiz_details.name
		}
        let attributes_ds = Object.assign({}, this.commonAttributeUpdaterFunction(), this.commonAttributeL2ExamUpdaterFunction(), quiz_details_attributes);
        Moengage.track_event('quiz_result', attributes_ds);
    }
}
