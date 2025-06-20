import { Component } from 'react';
import styles from './UpcomingLiveClassCard.module.css';
import { Card } from 'react-bootstrap';
import clock_icon from './assets/clock_icon.png';
import gray_clock_icon from './assets/clock_icon_gray.png';
import { formatDate, formatTimeWithLocalizedAMPM } from '../../Constant';
import LiveClassCourseDetails from '../live_class_feature/live_class_course_details/LiveClassCourseDetails';

class UpcomingLiveClassCard extends Component {
    constructor(props) {
        super(props)
        this.state = {
            live_class_course_data: null
        }
    }

    getRelativeDayType = (date_str) => {
        const date = new Date(date_str);
        const today = new Date();
        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);

        // Normalize times
        today.setHours(0, 0, 0, 0);
        tomorrow.setHours(0, 0, 0, 0);
        date.setHours(0, 0, 0, 0);

        if (date.getTime() === today.getTime()) return this.props.translate('courses.live_class.today');
        if (date.getTime() === tomorrow.getTime()) return this.props.translate('courses.live_class.tomorrow');
        return null;
    }

    addMinutes(date_str, minutes) {
        // Fix format: Replace space with 'T' and ensure proper timezone parsing
        let iso_str = date_str.replace(' ', 'T');
        // If it ends with '+00' or similar, make it ISO 8601 compatible
        if (!iso_str.endsWith('Z') && iso_str.includes('+')) {
            iso_str = iso_str.replace(/\+00$/, 'Z');
        }
        const date = new Date(iso_str);
        date.setMinutes(date.getMinutes() + minutes);
        return date.toISOString();
    }

    openLiveClassCourse = (course_id) => {
         const matched_course = this.props.live_class_course_cards_data.find(data => data[0] === course_id);
        if (matched_course) {
            this.setState({ live_class_course_data: matched_course})
        }
    }

    getDayOrdate = (date) => {
        const get_relative_date_type = this.getRelativeDayType(date);
        return [this.props.translate('courses.live_class.today'), this.props.translate('courses.live_class.tomorrow')].includes(get_relative_date_type)
            ? get_relative_date_type
            : formatDate(date);
    }

    render() {
        return (
            <div>
                {this.props.upcoming_live_class_card_data && this.props.upcoming_live_class_card_data.length > 0
                    ? <div className='row'>
                        <div className='col-12'>
                            <div className='row'>
                                <div className='col-12'>
                                    <div className='row'>
                                        <div className='col-9 col-md-10 col-sm-10'>
                                            <div className={styles.course_heading}>{this.props.translate('courses.live_class.upcoming_live_class_heading')}</div>
                                        </div>
                                        <div className='col-3 col-md-2 col-sm-2'>
                                            <div className={styles.view_all} onClick={() => { this.props.tabSwitchL2Page(4) }}>{this.props.translate('courses.common_btn_txt.view_all')}</div>
                                        </div>
                                    </div>
                                    <div className={styles.course_sub_heading}>{this.props.translate('courses.live_class.sub_title')}</div>
                                </div>
                            </div>
                            <div className='row m-0' style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.5em', minHeight: '100px' }}>
                                {this.props.upcoming_live_class_card_data && this.props.upcoming_live_class_card_data.length > 0
                                    ? this.props.upcoming_live_class_card_data.slice(0,3).map((data, index) => (
                                        <div className='col-10 col-sm-7 col-md-6 p-0 d-flex align-items-stretch' key={index}>
                                            <Card style={{ width: '95%', borderRadius: '0.5rem', marginBottom: '12px' }} onClick={() => this.openLiveClassCourse(data[2])}>
                                                <Card.Header className={styles.card_header} style={{ background: [this.props.translate('courses.live_class.today')].includes(this.getRelativeDayType(data[6])) ? '#B40000' : 'gray' }}>
                                                    <div className='d-flex align-items-center' style={{ color: 'white', fontSize: '12px' }}>
                                                        <img src={[this.props.translate('courses.live_class.today')].includes(this.getRelativeDayType(data[6])) ? clock_icon : gray_clock_icon} width={20} height={15} loading="lazy" style={{ marginRight: '5px' }} alt="icon" />
                                                        <div style={{ marginRight: '5px' }}>{this.getDayOrdate(data[6])}<span>,</span></div>
                                                        <div>{formatTimeWithLocalizedAMPM(data[6])} {this.props.translate('courses.live_class.to')} {formatTimeWithLocalizedAMPM(this.addMinutes(data[6], data[7]))}</div>
                                                    </div>
                                                </Card.Header>
                                                <Card.Body style={{ padding: '.5rem 0.5em', fontSize: '12px' }}>
                                                    <div className='row' style={{padding: data[13]?.[0] && data[13]?.[1]  ? '' : '10px 0'}}>
                                                        <div className='col-9 align-self-center'>
                                                            <div className={`${data[13]?.[0] ? 'd-block' : 'd-none'} ${styles.subject_name}`}> {data[13]?.[0]} </div>
                                                            <div className={styles.lecture_name}>{data[3]}</div>
                                                            <div className={`${data[13]?.[1] ? 'd-block' : 'd-none'} ${styles.teacher_name}`} style={{ paddingBottom: '5px' }}>{this.props.translate('courses.live_class.by')} {data[13]?.[1]}</div>
                                                        </div>
                                                        <div className='col-3 text-end'>
                                                            <button type="button" style={{ borderRadius: '3px', border: '1px solid #6c757d',color: '#000000', fontSize: '10px', margin: '5px 0' }}>{this.props.language_json[parseInt(data[14])].lang_code}</button>
                                                        </div>
                                                    </div>
                                                </Card.Body>
                                            </Card>
                                        </div>
                                    ))
                                    : null
                                }
                            </div>
                        </div>
                    </div>
                    : null
                }
                {this.state.live_class_course_data !== null
                    ? <LiveClassCourseDetails translate={this.props.translate} app_language={this.props.app_language} course_data={this.state.live_class_course_data} language_json={this.props.language_json} currency={this.props.currency} paymentSuccessCallback={this.props.paymentSuccessCallback} username={this.props.username} hideCourseDetailsScreen={() => this.setState({ live_class_course_data: null })}/>
                    : null
                }
            </div>
        );
    }
}

export default UpcomingLiveClassCard;