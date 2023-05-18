import { Component } from 'react';
import { importAllImages } from '../../../../Constant';
import styles from './LiveClassPurchasedCourseScreen.module.css';
import LiveClassScheduleData from './LiveClassScheduleData';

const images = importAllImages(require.context('../../assets', false, /\.(gif|jpe?g|svg)$/));

export default class LiveClassPurchasedCourseScreen extends Component {
    constructor(props) {
        super(props);

        const [active_live_class_data, inactive_live_class_data] = this.preparePurchasedCourseSubjectsData();
        this.active_live_class_data = active_live_class_data;
        this.inactive_live_class_data = inactive_live_class_data;
        this.state = {
            active_tab: this.active_live_class_data.length !== 0 ? 0 : 1
        };
    }

    preparePurchasedCourseSubjectsData() {
        // Mapping subjects data using subject id
        // Here we are appending subject data into scheduled classes based on subject id
        let subject_details = Object.entries(JSON.parse(this.props.live_class_purchased_course_details.course_description).subjects);
        let live_class_data = this.props.live_class_purchased_course_details.scheduled_classes_in_course;
        for (let i = 0; i < live_class_data.length; i++) {
            for (let j = 0; j < subject_details.length; j++) {
                if (live_class_data[i][1] === subject_details[j][0]) {
                    live_class_data[i].push(subject_details[j]);
                }
            }
        }
        // Return the array of active and inactive live class data
        return [live_class_data.filter(data => data[9] === true), live_class_data.filter(data => data[9] === false)];
    }

    toggleLiveClassScreen(is_active_live_class_screen) {
        // Set the active tab
        this.setState({
            active_tab: is_active_live_class_screen ? 0 : 1
        });
    }

    render() {
        return (
            <div>
                <div className={`row  ${styles.live_class_header_tab}`}>
                    <div className={`col text-center ${this.state.active_tab === 0 ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(true)}>Upcoming Classes</div>
                    <div className={`col text-center ${this.state.active_tab === 1 ? styles.active_tab_list : styles.inactive_tab_list}`} onClick={() => this.toggleLiveClassScreen(false)}>Past Classes</div>
                </div>
                <div>
                    <div style={{ display: this.state.active_tab === 0 ? 'block' : 'none' }}>
                        {this.active_live_class_data.length !== 0 && this.active_live_class_data.map((data) => {
                            return <LiveClassScheduleData live_class_data={data} key={data[0]} />
                        })}
                    </div>
                    <div style={{ display: this.state.active_tab === 1 ? 'block' : 'none' }}>
                        {this.inactive_live_class_data.length !== 0 && this.inactive_live_class_data.map((data) => {
                            return <LiveClassScheduleData live_class_data={data} key={data[0]} />
                        })}
                    </div>
                </div>
                {(this.active_live_class_data.length === 0 && this.state.active_tab === 0) || (this.inactive_live_class_data.length === 0 && this.state.active_tab === 1)
                    ? <div className={styles.live_class_not_available}>
                        <img className={styles.live_class_not_available_img} loading='lazy' src={images['unpurchased_course.svg']} alt='course not availabe'></img>
                        <div className={styles.live_class_not_available_msg}>
                            {this.state.active_tab === 0 ? 'No Upcoming Classes!' : 'No Past Classes!'}
                        </div>
                    </div>
                    : null
                }
            </div>
        )
    }
}