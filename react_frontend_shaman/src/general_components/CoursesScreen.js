import { Component } from 'react'
import { BASE_URL, formatDate, overflow_multiline_text_style } from '../Constant';
import { Card } from 'react-bootstrap';
import styles from './CoursesScreen.module.css';
import arrow from '../assests/video_arrow.svg';
import CardImages from './CardImage';

export default class CoursesScreen extends Component {

    render() {
        return (
            <>
                <div className='row' style={{ margin: '0 0.1em' }} >
                    {this.props.courses_data.map((data) => {
                        return (
                            <div className='col-12 col-md-6 col-sm-6' key={data[0]}>
                                <Card className={styles.course_cards} onClick={() => { this.props.courseClickHandler(data[0]) }}>
                                    <Card.Body style={{ padding: '0.4rem' }}>
                                        <div className="row" style={{minHeight: '3.85em', alignItems: 'center'}}>
                                            <div className={`col-3 ${styles.course_cards_img_container}`}>
                                                <CardImages image_src={`${BASE_URL}${data[2]}`} />
                                            </div>
                                            <div className="col-7" style={{ margin: 'auto 0' }}>
                                                <div className="row">
                                                    <span className={`col-12 ${styles.course_section}`} style={{...overflow_multiline_text_style}}>{data[1]}</span>
                                                </div>
                                                <div className="row">
                                                    <span className={`col-12 ${styles.course_section}`} style={{ color: '#9f1d1d', fontWeight: '400', fontSize: '0.75em' }}>
                                                        {data[3]} {data[3] > 1 ? this.props.course_feature + 's' : this.props.course_feature}&nbsp;
                                                        {data[4] !== undefined && data[4] !== null && this.props.course_feature === 'Video'
                                                            ? data[5]
                                                                ? `| ${this.props.translate('courses.video_course.valid_till')}: ${formatDate(data[4])}`
                                                                : `| ${this.props.translate('courses.video_course.validity')}: ${data[4]} ${data[4] > 1 ? ' ' + this.props.translate('courses.video_course.days') : ' ' + this.props.translate('courses.video_course.day')}`
                                                            : null
                                                        }
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="col-2 m-auto">
                                                <img style={{ width: '1.8em', transform: this.props.app_language === 'ar' ? 'rotate(180deg)' : '' }} src={arrow} alt='arrow'></img>
                                            </div>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </div>
                        )
                    })}
                </div>
            </>
        )
    }
}