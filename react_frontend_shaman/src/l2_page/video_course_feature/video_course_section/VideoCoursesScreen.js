import { Component } from 'react';
import { getParamValueOrPathNameFromMwebURL } from '../../../Constant';
import CoursesScreen from '../../../general_components/CoursesScreen';
import CourseBanners from '../../../general_components/CourseBanners';
import ShowParentOrListScreenModal from '../../../general_components/ShowParentOrListScreen';

export default class VideoCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_next_modal: false
        };
        // The only point of "video_course_id" as class variable is to help prevent repeated API calls during consecutive opening
        this.video_course_id = null;
    }

    toggleNextModal = (video_course_id) => {
        // Checking sameness of "video_course_id" will prevent extra API call when the same video course is being opened twice consecutively
        if (this.video_course_id === video_course_id) {
            this.setState({
                show_next_modal: true
            });
            return;
        }
        this.video_course_id = video_course_id;
        this.props.updateVideoCourseDataInState(video_course_id, () => {
            this.setState({
                show_next_modal: true
            });
        });
    }

    componentDidMount() {
        // This code is written to check whether we need to open the list screen or not. This case implies that user navigates here from homepage.
        const course_id = getParamValueOrPathNameFromMwebURL('vdco_id');
        if (course_id) {
            this.toggleNextModal(course_id);
        }
    }

    render() {
        return (
            <div className="row h-100">
                {this.props.video_courses_data !== null && this.props.video_courses_data.length > 0
                    ? <div className="col-12">
                        <CourseBanners banner_data={this.props.video_courses_data} bannerClickHandler={this.toggleNextModal} />
                        <CoursesScreen courses_data={this.props.video_courses_data} course_feature={this.props.translate('courses.video_course.video')} courseClickHandler={this.toggleNextModal} translate={this.props.translate} app_language={this.props.app_language} />
                    </div>
                    : null
                }
                {this.state.show_next_modal
                    ? <ShowParentOrListScreenModal translate={this.props.translate} app_language={this.props.app_language} paymentSuccessCallback={this.props.paymentSuccessCallback} course_api_response={this.props.video_course_api_response} hideModal={() => this.setState({ show_next_modal: false })} is_video_course={true} />
                    : null
                }
            </div>
        )
    }
}