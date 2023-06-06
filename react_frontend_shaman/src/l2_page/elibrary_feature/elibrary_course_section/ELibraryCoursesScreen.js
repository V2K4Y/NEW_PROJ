import { Component } from 'react'
import { egAPICall, custom_modal_styles } from '../../../Constant';
import { Modal } from 'react-bootstrap';
import { Loader } from '../../../general_components/loader/Loader';
import { MdArrowBackIosNew } from "react-icons/md";
import ErrorHandling from '../../../general_components/ErrorHandling';
import CoursesScreen from '../../../general_components/CoursesScreen';
import CourseBanners from '../../../general_components/CourseBanners';
import ELibraryListScreenBase from '../elibrary_list_section/ELibraryListScreenBase';

export default class ELibraryCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_api_call_error_msg: null,
            elibrary_course_api_response: [],
            show_modal_elibrary_screen: false,
            api_call_data_loading: false
        }
        this.elibrary_course_id = null;
    }

    updateELibraryCourseDataInState = (callback) => {
        // API call for e-library course details
        let url = `/api/v2/cart/exam_package/0?ebco_id=${this.elibrary_course_id}`;
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                eg_this.setState({
                    elibrary_course_api_response: resp.result.data.ebook_course_details
                });
            } else {
                this.errorStateHandler(resp.msg);
            }
            if (callback !== null) { callback(); }
        }, this);
    }

    toggleModalELibraryScreen = (elibrary_course_id) => {
        // Close the modal and return if "toggleModalELibraryScreen" was called when modal was already open
        if (this.state.show_modal_elibrary_screen) {
            this.setState({
                show_modal_elibrary_screen: false
            });
            return;
        }
        // Avoid api call if same elibrary course opened twice consecutively
        if (this.elibrary_course_id === elibrary_course_id) {
            this.setState({
                show_modal_elibrary_screen: true
            });
            return;
        }
        this.elibrary_course_id = elibrary_course_id;
        this.setState({ api_call_data_loading: true });
        this.updateELibraryCourseDataInState(() => {
            this.setState({
                show_modal_elibrary_screen: true
            });
        });
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (error_msg !== null) {
            this.setState({ show_api_call_error_msg: error_msg });
        } else if (return_error_msg) {
            return this.state.show_api_call_error_msg;
        } else {
            this.setState({ show_api_call_error_msg: null });
        }
    }

    render() {
        return (
            <div className="row">
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                <div className="col-12">
                    <CourseBanners banner_data={this.props.elibrary_courses_data} bannerClickHandler={this.toggleModalELibraryScreen} />
                    <CoursesScreen courses_data={this.props.elibrary_courses_data} course_feature='E-Book' courseClickHandler={this.toggleModalELibraryScreen} />
                </div>
                <Modal show={this.state.show_modal_elibrary_screen} fullscreen={true} onEntered={() => { this.setState({ api_call_data_loading: false }) }}>
                    <Modal.Header style={{ justifyContent: 'unset' }}>
                        <MdArrowBackIosNew onClick={() => this.toggleModalELibraryScreen(null)}></MdArrowBackIosNew>
                        <div style={{ marginLeft: '3%', fontWeight: '600' }}>{this.state.elibrary_course_api_response[1]}</div>
                    </Modal.Header>
                    <Modal.Body style={custom_modal_styles.modal_body}>
                        <ELibraryListScreenBase elibrary_course_api_response={this.state.elibrary_course_api_response} refreshParentResponseState={this.updateELibraryCourseDataInState}/>
                    </Modal.Body>
                </Modal>
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
            </div>
        )
    }
}
