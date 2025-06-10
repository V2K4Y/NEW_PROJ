import { Component } from 'react'
import { getParamValueOrPathNameFromMwebURL } from '../../../Constant';
import CoursesScreen from '../../../general_components/CoursesScreen';
import CourseBanners from '../../../general_components/CourseBanners';
import ShowParentOrListScreenModal from '../../../general_components/ShowParentOrListScreen';

export default class ELibraryCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_next_modal: false
        }
        this.elibrary_course_id = null;
    }

    toggleModalELibraryScreen = (elibrary_course_id) => {
        // Avoid api call if same elibrary course opened twice consecutively
        if (this.elibrary_course_id === elibrary_course_id) {
            this.setState({
                show_next_modal: true
            });
            return;
        }
        this.elibrary_course_id = elibrary_course_id;
        this.props.updateELibraryCourseDataInState(elibrary_course_id, () => {
            this.setState({
                show_next_modal: true
            });
        });
    }

    componentDidMount() {
        // This code is written to check whether we need to open the list screen or not. This case implies that user navigates here from homepage.
        const course_id = getParamValueOrPathNameFromMwebURL('ebco_id');
        if (course_id) {
            this.toggleModalELibraryScreen(course_id);
        }
    }

    render() {
        return (
            <div className="row h-100">
                <div className="col-12">
                    <CourseBanners banner_data={this.props.elibrary_courses_data} bannerClickHandler={this.toggleModalELibraryScreen} />
                    <CoursesScreen courses_data={this.props.elibrary_courses_data} course_feature={this.props.translate('courses.elibrary.ebook')} courseClickHandler={this.toggleModalELibraryScreen} translate={this.props.translate} app_language={this.props.app_language}/>
                </div>
                {this.state.show_next_modal
                    ? <ShowParentOrListScreenModal translate={this.props.translate} app_language={this.props.app_language} paymentSuccessCallback={this.props.paymentSuccessCallback} course_api_response={this.props.elibrary_course_api_response} hideModal={() => this.setState({ show_next_modal: false })} is_elib={true} />
                    : null
                }
            </div>
        )
    }
}
