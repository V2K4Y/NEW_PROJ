import { Component } from 'react';
import LiveClassCoursesCards from './LiveClassCoursesCards';
import CourseBanners from '../../../general_components/CourseBanners';
import LiveClassCourseDetails from '../live_class_course_details/LiveClassCourseDetails';
import Search from '../../../general_components/Search/Search';

export default class LiveClassCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            live_class_course_data: null,
            // This search_filter_data variable will have filtered data from Search component 
            search_filter_data: this.props.live_class_course_cards_data
        };
    }

    render() {
        return (
            this.props.live_class_course_cards_data !== null
                ? <>
                    <div className="h-100" style={{  padding: '0.8em' }}>
                        <div className={`row ${this.state.search_filter_data?.length === 0 ? 'h-100' : ''}`}>
                            <div className="col-12">
                                <CourseBanners banner_data={this.props.live_class_course_cards_data} bannerClickHandler={(course_data) => this.setState({ live_class_course_data: course_data })} is_live_class_banner={true} />
                                <div className="row" style={{ ...(this.state.search_filter_data?.length === 0 && { flexGrow: 1, height: '68%', }) }}>
                                    {this.props.live_class_course_cards_data.length > 1
                                        ? <Search data_to_be_filtered={this.props.live_class_course_cards_data} setFilteredData={(data) => this.setState({ search_filter_data: data })} is_folder_screen={false} search_placeholder={this.props.translate('courses.search_placeholder.course')} />
                                        : null
                                    }
                                </div >
                            </div>
                            {this.state.search_filter_data?.map((data, index) => {
                                return (
                                    <div className={`col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                        <LiveClassCoursesCards translate={this.props.translate} app_language={this.props.app_language} paymentSuccessCallback={this.props.paymentSuccessCallback} data={data} language_json={this.props.language_json} currency={this.props.currency} username={this.props.username} />
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    {this.state.live_class_course_data !== null
                        ? <LiveClassCourseDetails translate={this.props.translate} app_language={this.props.app_language} paymentSuccessCallback={this.props.paymentSuccessCallback} course_data={this.state.live_class_course_data} language_json={this.props.language_json} currency={this.props.currency} username={this.props.username} hideCourseDetailsScreen={() => this.setState({ live_class_course_data: null })} />
                        : null
                    }
                </>
                : null
            
        )
    }
}