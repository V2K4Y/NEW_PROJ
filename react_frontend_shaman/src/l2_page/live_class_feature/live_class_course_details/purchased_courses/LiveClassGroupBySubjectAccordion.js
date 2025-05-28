import { Component } from 'react';
import { Accordion } from 'react-bootstrap';
import LiveClassScheduleData from './LiveClassScheduleData';
import styles from './LiveClassScheduleData.module.css';
import CustomToggleAccordionButton from '../CustomToggleAccordionButton';

export default class LiveClassGroupBySubjectAccordion extends Component {
    /*
        DS of 'this.props.live_class_data'
            0 - subject_id
            1 - ['subject_name', 'teacher_name']
            2 - lecture_array
                [
                    0 - id
                    1 - subject_id
                    2 - lecture_name
                    3 - zoom_meeting_id
                    4 - zoom_meeting_password
                    5 - meeting_scheduled_date
                    6 - duration_minutes
                    7 - dropbox_video_available
                    8 - attendee_count
                    9 - is_schedule_active
                    10 - live_stream_url
                    11 - study_material_data - [[pdf_id, pdf_name]]
                    12 - is_recording_enabled
                    13 - ['subject_name', 'teacher_name']
                ]
    */

    checkIsLiveClassStarted = () => {
        return this.props.live_class_data[2].some(data => data[3] !== null && data[4] !== null && data[9]);
    }

    render() {
        return (
            this.props.live_class_data[2].length > 0 ?
                <Accordion>
                    <div className={styles.accordion_container} style={{ marginBottom: '0.8rem', borderRadius: '8px', boxShadow: '1.5px 1.5px 6px 0px rgba(0, 0, 0, 0.1)' }}>
                        <div className={styles.accordion_button_container}>
                            <CustomToggleAccordionButton translate={this.props.translate} app_language={this.props.app_language} eventKey={`${this.props.live_class_data[0]}`} subject_name={this.props.live_class_data[1][0].toUpperCase()} teacher_name={this.props.live_class_data[1][1]} is_live_class_started={this.checkIsLiveClassStarted()} />
                        </div>
                        {this.props.live_class_data[2].map((lecture_data, lecture_idx) => {
                            return (
                                <Accordion.Collapse eventKey={`${this.props.live_class_data[0]}`} key={`idx_sub${lecture_idx}`}>
                                    <LiveClassScheduleData translate={this.props.translate} app_language={this.props.app_language} live_class_data={lecture_data} playVideo={this.props.playVideo} downloadRecordedVideo={this.props.downloadRecordedVideo} downloaded_videos_data={this.props.downloaded_videos_data} course_data={this.props.course_data} updateDownloadedData={this.props.updateDownloadedData} is_group_by_subject={true} lecture_idx={lecture_idx} getZoomSDKCredentials={this.props.getZoomSDKCredentials} />
                                </Accordion.Collapse>
                            )
                        })}
                    </div>
                </Accordion>
                : null
        )
    }
}
