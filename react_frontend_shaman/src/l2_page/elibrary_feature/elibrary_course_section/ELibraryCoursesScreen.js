import { Component } from 'react'
import { egAPICall } from '../../../Constant';
import ErrorHandling from '../../../general_components/ErrorHandling';
import CoursesScreen from '../../../general_components/CoursesScreen';
import CourseBanners from '../../../general_components/CourseBanners';

export default class ELibraryCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            elibrary_courses_data: [],
            show_api_call_error_msg: null
        }
        this.l2_id = null;
    }

    async load(l2_id, tabSwitchPostReady) {
        /* 
        1. We have kept the name of argument "tabSwitchPostReady" like that, instead of "callback" because its exclusively getting used for callback, after tab switching.
           Same convention has also been followed for other functions defined in L2Page.js like "updateTestTabIframeUrl" or "apiCallForQuizAndTests".
        2. Also if data is already available for the L2, then this function avoids doing API call.
        */
        if (this.l2_id === l2_id) {
            tabSwitchPostReady();
            return;
        }
        this.l2_id = l2_id;
        // Get data of E-Library courses and update state "elibrary_courses_data"
        let opt_req_parameters = {
            data: {
                'action': 'get_ebook_courses_with_l2_id',
                'l2_id': this.l2_id
            },
            method: 'POST'
        }
        let url = '/api/v2/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({ elibrary_courses_data: resp.result.data });
        } else {
            this.setState({ show_api_call_error_msg: resp.msg });
        }
        tabSwitchPostReady();
    }

    errorMessage = (show_error_msg = false) => {
        // Show the error message or reset the state based on the argument
        if (show_error_msg) {
            return this.state.show_api_call_error_msg;
        } else {
            this.setState({ show_api_call_error_msg: null });
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <CourseBanners banner_data={this.state.elibrary_courses_data} />
                    <CoursesScreen courses_data={this.state.elibrary_courses_data} course_feature='E-Books' />
                </div>
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorMessage={this.errorMessage} />
                    : null
                }
            </div>
        )
    }
}