import { Component } from 'react';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from './EGBackArrow';
import ParentFolderScreen from './parent_folder_screen/ParentFolderScreen';
import VideosListScreenBase from '../l2_page/video_course_feature/video_list_section/VideoListScreenBase';
import { custom_modal_styles } from '../Constant';
import ELibraryListScreenBase from '../l2_page/elibrary_feature/elibrary_list_section/ELibraryListScreenBase';

export default class ShowParentOrListScreenModal extends Component {

    render() {
        return (
            <>
                {this.props.course_api_response !== null
                    ? <Modal show={true} fullscreen={true}>
                        <Modal.Header style={{ ...custom_modal_styles.modal_header }}>
                            <MdArrowBackIosNew onClick={() => this.props.hideModal()}></MdArrowBackIosNew>
                            <div style={{ fontWeight: '600' }}>{this.props.is_video_course ? this.props.course_api_response.video_course_details[1] : this.props.course_api_response.ebook_course_details[1]}</div>
                        </Modal.Header>
                        <Modal.Body style={custom_modal_styles.modal_body}>
                            {(this.props.course_api_response.folder_details !== undefined)
                                ? <ParentFolderScreen translate={this.props.translate}  app_language={this.props.app_language} course_api_response={this.props.course_api_response} is_video_course={this.props.is_video_course} paymentSuccessCallback={this.props.paymentSuccessCallback} />
                                : this.props.is_video_course
                                    ? <VideosListScreenBase translate={this.props.translate} app_language={this.props.app_language} paymentSuccessCallback={this.props.paymentSuccessCallback} video_course_api_response={this.props.course_api_response} folder_id={null} />
                                    : <ELibraryListScreenBase translate={this.props.translate} paymentSuccessCallback={this.props.paymentSuccessCallback} elibrary_course_api_response={this.props.course_api_response.ebook_course_details} folder_id={null} allow_e_books_download={this.props.course_api_response.allow_e_books_download} />
                            }
                        </Modal.Body>
                    </Modal>
                    : null
                }
            </>
        )
    }
}