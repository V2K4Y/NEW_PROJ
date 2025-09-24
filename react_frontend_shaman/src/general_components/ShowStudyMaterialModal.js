import { useState } from 'react';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from './EGBackArrow';
import { Loader } from './loader/Loader';
import { ELibraryCard } from '../l2_page/elibrary_feature/elibrary_list_section/ELibraryCard';
import { custom_modal_styles } from '../Constant';
import ErrorHandling from './ErrorHandling';

const ShowStudyMaterialModal = ({ course_api_response, hideStudyMaterialModal, study_material_data, is_video_pdf }) => {
    const [show_loader_pdf_viewer, setLoaderPdfViewer] = useState(false);
    const [show_api_call_error_msg, setApiCallErrorMsg] = useState(null);

    const errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return show_api_call_error_msg; }
        setApiCallErrorMsg(error_msg);
    }

    return (
        <>
            <Modal show={true} fullscreen={true}>
                <Modal.Header style={{ justifyContent: 'unset' }}>
                    <MdArrowBackIosNew onClick={() => hideStudyMaterialModal()}></MdArrowBackIosNew>
                    <div style={{ fontWeight: '600' }}>{study_material_data[3]}</div>
                </Modal.Header>
                <Modal.Body style={custom_modal_styles.modal_body}>
                    {show_loader_pdf_viewer
                        ? <Loader />
                        : null
                    }
                    <div style={{ margin: '13px 11px' }}>
                        <ELibraryCard
                            state={{
                                course_api_response: course_api_response,
                                data: study_material_data,
                                video_pdf: is_video_pdf ? 'video_course_pdf' : 'live_class_pdf'
                            }}
                            handlers={{
                                updateLoaderState: (loader_state) => setLoaderPdfViewer(loader_state),
                                errorStateHandler: errorStateHandler
                            }}
                        />
                    </div>
                </Modal.Body>
            </Modal>
            {show_api_call_error_msg !== null
                ? <ErrorHandling errorStateHandler={errorStateHandler} />
                : null
            }
        </>
    )
}

export default ShowStudyMaterialModal