import { Component } from 'react';
import { egAPICall } from '../../../Constant';
import styles from './LiveClassCourseScreen.module.css';
import LiveClassCoursesData from './LiveClassCoursesData';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets', false, /\.(gif|jpe?g|svg)$/));
export default class LiveClassCourseScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            live_class_unpurchased_courses_data: [],
            live_class_purchased_courses_data: [],
            active_tab: null
        };
        this.l2_id = null;
    }

    async load(l2_id, tabSwitchPostReady) {
        // If data is already available for the L2, then this function avoids doing API call.
        if (this.l2_id === l2_id && (this.state.live_class_unpurchased_courses_data.length > 0 || this.state.live_class_purchased_courses_data.length > 0)) {
            tabSwitchPostReady();
            return;
        }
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
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        // Separating the purchased and unpurchased courses through state
        this.setState({
            live_class_unpurchased_courses_data: resp.result.data.live_class_course_details.filter(data => data[10] === false),
            live_class_purchased_courses_data: resp.result.data.live_class_course_details.filter(data => data[10] === true)
        }, () => {
            tabSwitchPostReady();
            if (this.state.live_class_purchased_courses_data.length > 0) {
                // To show the 'My Learning' (Purchased Courses) initially if available
                this.setState({ active_tab: 1 });
                return;
            } 
            this.setState({ active_tab: 0 });
        });
    }

    toggleLiveClassScreen(is_unpurchased_screen) {
        // Set the active tab
        this.setState({
            active_tab: is_unpurchased_screen ? 0 : 1
        });
    }

    render() {
        return (
            <div>
                <div className={`row  ${styles.live_class_header_tab}`}>
                    <div className={`col text-center ${this.state.active_tab === 0 ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(true)}>Courses</div>
                    <div className={`col text-center ${this.state.active_tab === 1 ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(false)}>My Learning</div>
                </div>
                {this.state.active_tab === 0 && this.state.live_class_unpurchased_courses_data.length !== 0
                    ? <div className={`row ${styles.journey_title}`}>
                        <span className='col-12'>Start your preparation journey</span>
                    </div>
                    : null
                }
                <div style={{ margin: '3.5% 3%' }}>
                    <div className='show_live_class_unpurchased_courses_screen' style={{ display: this.state.active_tab === 0 ? 'block' : 'none' }}>
                        {this.state.live_class_unpurchased_courses_data.length !== 0
                            ? this.state.live_class_unpurchased_courses_data.map((data) => {
                                return <LiveClassCoursesData key={data[0]} data={data} language_json={this.props.language_json} />
                            })
                            : <div className={styles.courses_not_availabe}>
                                <div className={styles.courses_not_available_msg}>COURSES ARE <br /> NOT AVAILABLE</div>
                                <img className={styles.courses_not_available_img} loading='lazy' src={images['unpurchased_course.svg']} alt='course not availabe'></img>
                                <div className={styles.courses_update_msg}>We will update you soon</div>
                            </div>
                        }
                    </div>
                    <div className='show_live_class_purchased_courses_screen' style={{ display: this.state.active_tab === 1 ? 'block' : 'none' }}>
                        {this.state.live_class_purchased_courses_data.length !== 0
                            ? this.state.live_class_purchased_courses_data.map((data) => {
                                return <LiveClassCoursesData key={data[0]} data={data} language_json={this.props.language_json} />
                            })
                            : <div className={styles.courses_not_availabe}>
                                <div className={styles.courses_not_available_msg}>YOU HAVE NO <br /> LIVE CLASSES</div>
                                <img className={styles.courses_not_available_img} loading='lazy' src={images['purchased_course.svg']} alt='course not availabe'></img>
                                <div className={styles.courses_update_msg}>Purchase the live courses <br /> and start learning</div>
                            </div>
                        }
                    </div>
                </div>
            </div>
        )
    }
}