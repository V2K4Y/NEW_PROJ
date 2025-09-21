import { Component } from 'react';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from './EGBackArrow';
import { Loader } from './loader/Loader';
import { ELibraryCard } from '../l2_page/elibrary_feature/elibrary_list_section/ELibraryCard';
import { custom_modal_styles } from '../Constant';
import ErrorHandling from './ErrorHandling';

export default class ShowStudyMaterialModal extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_loader_pdf_viewer: false,
            show_api_call_error_msg: null
        };
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    render() {
        return (
            <>
                <Modal show={true} fullscreen={true}>
                    <Modal.Header style={{ justifyContent: 'unset' }}>
                        <MdArrowBackIosNew onClick={() => this.props.hideStudyMaterialModal()}></MdArrowBackIosNew>
                        <div style={{ fontWeight: '600' }}>{this.props.study_material_data[3]}</div>
                    </Modal.Header>
                    <Modal.Body style={custom_modal_styles.modal_body}>
                        {this.state.show_loader_pdf_viewer
                            ? <Loader />
                            : null
                        }
                        <div style={{ margin: '13px 11px' }}>
                            <ELibraryCard
                                state={{
                                    course_api_response: this.props.course_api_response,
                                    data: this.props.study_material_data,
                                    video_pdf: this.props.is_video_pdf ? 'video_course_pdf' : 'live_class_pdf'
                                }}
                                handlers={{
                                    updateLoaderState: (loader_state) => this.setState({ show_loader_pdf_viewer: loader_state }),
                                    errorStateHandler: this.errorStateHandler,

                                }}
                            />
                        </div>
                    </Modal.Body>
                </Modal>
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
            </>
        )
    }
}