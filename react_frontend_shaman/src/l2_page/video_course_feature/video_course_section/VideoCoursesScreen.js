import { Component } from 'react';
import { egAPICall, custom_modal_styles } from '../../../Constant';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../../general_components/EGBackArrow';
import VideosListScreenBase from '../video_list_section/VideoListScreenBase';
import CoursesScreen from '../../../general_components/CoursesScreen';
import CourseBanners from '../../../general_components/CourseBanners';
import ParentFolderScreen from '../../../general_components/parent_folder_screen/ParentFolderScreen';

export default class VideoCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            video_courses_data: [],
            show_next_modal: false
        };
        // The only point of adding "l2_id" and "video_course_id" as class variable is to help prevent repeated API calls during consecutive opening
        this.l2_id = null; this.video_course_id = null;
    }

    async load(l2_id, video_course_ids_array) {
        // If data is already available for the L2, then this function avoids doing API call.
        if (this.l2_id === l2_id && this.state.video_courses_data.length > 0) { 
            return;
        }
        // Show loader
        this.l2_id = l2_id;
        // Get data of video courses and update state "video_courses_data"
        let opt_req_parameters = {
            data: {
                'action': 'get_video_course_details_for_multi_course_dashboard_ui',
                'course_ids': JSON.stringify(video_course_ids_array)
            },
            method: 'POST',
        };
        let url = '/api/v2/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        this.setState({
            video_courses_data: resp.result.data
        });
    }

    toggleNextModal = (video_course_id) => {
        // Close the modal and return if "show_next_modal" was called when modal was already open
        if (this.state.show_next_modal) {
            this.setState({
                show_next_modal: false,
            });
            return;
        }
        // Checking sameness of "video_course_id" will prevent extra API call when the same video course is being opened twice consecutively
        if (this.video_course_id === video_course_id) {
            this.setState({
                show_next_modal: true
            });
            return;
        }
        this.video_course_id = video_course_id;
        this.props.updateVideoCourseDataInState(true, video_course_id, () => {
            this.setState({
                show_next_modal: true
            });
        });
    }

    render() {
        return (
            <div className="row">
                {this.state.video_courses_data.length > 0
                    ? <div className="col-12">
                        <CourseBanners banner_data={this.state.video_courses_data} bannerClickHandler={this.toggleNextModal} />
                        <CoursesScreen courses_data={this.state.video_courses_data} course_feature='Video' courseClickHandler={this.toggleNextModal} />
                    </div>
                    : null
                }
                {this.props.video_course_api_response !== null
                    ? <Modal show={this.state.show_next_modal} fullscreen={true}>
                        <Modal.Header style={{ justifyContent: 'unset' }}>
                            <MdArrowBackIosNew onClick={() => this.toggleNextModal(null)}></MdArrowBackIosNew>
                            <div style={{ fontWeight: '600' }}>{this.props.video_course_api_response.video_course_details[1]}</div>
                        </Modal.Header>
                        <Modal.Body style={custom_modal_styles.modal_body}>
                            {(this.props.video_course_api_response.folder_details !== undefined)
                                ? <ParentFolderScreen course_api_response={this.props.video_course_api_response} refreshParentResponseState={this.props.updateVideoCourseDataInState} is_video_course={true} />
                                : <VideosListScreenBase refreshParentResponseState={this.props.updateVideoCourseDataInState} video_course_api_response={this.props.video_course_api_response} folder_id={null} />
                            }
                        </Modal.Body>
                    </Modal>
                    : null
                }
            </div>
        )
    }
}