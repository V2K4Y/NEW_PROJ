//=================================================================== CAMPAIGN PAGE MOENGAGE EVENTS ============================================================================================================

var CUSTOM_MOENGAGE_NAMESPACE = {
    /* Initialize name space with default function "commonAttributeUpdaterFunction". This function is responsible for update DS which will be used for calling moengage events
        DS holds following common attributes data:
        {
            'type': "success",
            'exam_id': exam_id,
            'exam_name': l2_name,
            'ts_pack_id': ts_pack_id,
            'ts_validity': ts_validity,
            'book_id': book.id,
            'pi_pack_id':pi_package_id,
            'pi_session': pi_session,
            'amount': amount,
            'utm_source': utm_source,
            'campaign_name': campaign_name
        }
    */ 
    commonAttributeUpdaterFunction: null
}

CUSTOM_MOENGAGE_NAMESPACE = {
    sendMoengageUserAttributes: function(name, email, phone_no, address, user_id) {
        Moengage.add_user_name(name);
        Moengage.add_email(email);
        Moengage.add_mobile(phone_no);
        Moengage.add_user_attribute("address", address);
        Moengage.add_unique_user_id(user_id);
    },
    moengageBuyNow: function() {
        // User clicked on the ‘BUY_NOW’ button. 
        Moengage.track_event('buy_now', CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction());
    },
    moengageAddToCart: function() {
        // It will be triggered when a user has successfully signed-in/logged-in/signed-up & he clicks on ‘buy now’ button.
        Moengage.track_event('add_to_cart', CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction());
    },
    moengagePackageOnChange: function() {
        // If any edits are done on the ‘add_to_cart’ screen by the user.
        Moengage.track_event('package_changed', CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction());
    },
    moengagePaymentInitiation: function(package_name) {
        // Click on the ‘Checkout’ button. This will be marked as ‘payment_initiate’.
        // Here copy the ds object instead of reference
        let attributes_ds = Object.assign({}, CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction());
        attributes_ds['package_name'] = package_name;
        attributes_ds['payment_gateway'] = 'razorpay';
        Moengage.track_event('payment_initiation', attributes_ds);
    },
    moengageUserVisit: function() {
        // User has visited marketing page (event should fire when page is loaded)
        Moengage.track_event('on_dynamic_page', CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction());
    },
    moengageCampaignUserSignedin: function(source, error, exam_id, utm_source) {
        // It is triggered when user is signed in
        let event_attributes_ds = {
            "type":  error === null ? 'success' : 'fail',
            "source": source,
            "exam_id": exam_id,
            "utm_source": utm_source,
            "error" : error
        }
        Moengage.track_event('signed_in', event_attributes_ds);
    },
    moengagePaymentComplete: function(package_name) {
        // User has completed the payment. This will be marked as ‘payement_complete’.
        // Here copy the ds object instead of reference
        let attributes_ds = Object.assign({}, CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction());
        attributes_ds['package_name'] = package_name;
        attributes_ds['payment_gateway'] = 'razorpay';
        return Moengage.track_event('payment_complete', attributes_ds);
    },
    moengagePaymentFailure: function(package_name) {
        // User payment is cancelled or failed. This will be marked as ‘payement_failure’.
        // Here copy the ds object instead of reference
        let attributes_ds = Object.assign({}, CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction());
        attributes_ds['package_name'] = package_name;
        attributes_ds['payment_gateway'] = 'razorpay';
        Moengage.track_event('payment_failure', attributes_ds);
    },
    moengageUserLoginSignup: function(source, error, event_type, exam_id, utm_source) {
        // Triggered on successful authorization from Google/Facebook.
        if (event_type === "login" || event_type === "signup") {
            let event_attributes_ds = {
                "type":  error === null ? 'success' : 'fail',
                "source": source,
                "exam_id": exam_id,
                "utm_source": utm_source,
                "error" : error
            }
            Moengage.track_event(event_type, event_attributes_ds);
        }
    }
}
