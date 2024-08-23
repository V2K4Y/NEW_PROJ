import { Component } from 'react'
import { getParamValueOrPathNameFromMwebURL, isIosMwebOpened } from '../../../Constant';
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
        // If opened in mWeb, then only we will check the url parameters and execute further
        if (isIosMwebOpened()) {
            // This code is written to check whether we need to open the list screen or not. This case implies that user navigates here from homepage.
            const course_id = getParamValueOrPathNameFromMwebURL('ebco_id');
            if (course_id) {
                this.toggleModalELibraryScreen(course_id);
            }
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <CourseBanners banner_data={this.props.elibrary_courses_data} bannerClickHandler={this.toggleModalELibraryScreen} />
                    <CoursesScreen courses_data={this.props.elibrary_courses_data} course_feature='E-Book' courseClickHandler={this.toggleModalELibraryScreen} />
                </div>
                {this.state.show_next_modal
                    ? <ShowParentOrListScreenModal course_api_response={this.props.elibrary_course_api_response} hideModal={() => this.setState({ show_next_modal: false })} refreshParentResponseState={this.props.updateELibraryCourseDataInState} is_elib={true} />
                    : null
                }
            </div>
        )
    }
}
