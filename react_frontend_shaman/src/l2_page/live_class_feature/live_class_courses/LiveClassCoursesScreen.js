import { Component } from 'react';
import { egAPICall } from '../../../Constant';
import LiveClassCoursesCards from './LiveClassCoursesCards';
import CourseBanners from '../../../general_components/CourseBanners';
import LiveClassCourseDetails from '../live_class_course_details/LiveClassCourseDetails';

export default class LiveClassCoursesScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            live_class_course_data: null
        };
        this.l2_id = null;
    }

    load(l2_id, callback) {
        this.l2_id = l2_id;
        // Get data of live class courses and update state
        let opt_req_parameters = {
            data: {
                'action': 'get_live_class_courses_with_l2_id',
                'l2_id': l2_id
            },
            method: 'POST'
        };
        let url = '/api/v2/android/generic_handler';
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                callback(resp.result.data.live_class_course_details);
            }
        }, this, opt_req_parameters)
    }

    render() {
        return (
            this.props.live_class_course_cards_data !== null
                ? <>
                    <div className="h-100" style={{ margin: '0.8em' }}>
                        <div className='row'>
                            <div className="col-12">
                                <CourseBanners banner_data={this.props.live_class_course_cards_data} bannerClickHandler={(course_data) => this.setState({ live_class_course_data: course_data })} is_live_class_banner={true} />
                            </div>
                            {this.props.live_class_course_cards_data.map((data, index) => {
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