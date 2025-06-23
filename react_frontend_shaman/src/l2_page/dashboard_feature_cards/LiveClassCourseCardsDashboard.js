import { Component } from 'react';
import { Card } from 'react-bootstrap';
import styles from './LiveClassCourseCardsDashboard.module.css';
import CountIcon from './assets/class_count_icon.svg'
import CardImages from '../../general_components/CardImage.js';
import { BASE_URL, overflow_multiline_text_style } from '../../Constant.js';
import LiveClassCourseDetails from '../live_class_feature/live_class_course_details/LiveClassCourseDetails.js';

export default class LiveClassCourseCardsDashboard extends Component {
    /*
        This class is defined to show the live class course cards
        Props received by this class- 
            1. live_class_course_cards_data - DS of 'live_class_course_cards_data'
                1 - course name
                2.- lang_code
                3. -description
                4 - course logo mobile
                5 - course logo desktop
                6. - course_start_date
                7. - course_end_date
                8. - total_classes
                9 - original price
                10 - current price
                11. -live_course_purchased
                12. -live_course_free_status
            2. language_json
    */

   constructor(props) {
        super(props);

        this.state = {
            live_class_course_data: null
        };
    }

    render() {
        return (
            <>
                {this.props.live_class_course_cards_data !== null
                    ?
                    <div className='mb-3'>
                        <div className='row'>
                            <div className='col-12'>
                                <div className={styles.course_heading}>{this.props.translate('courses.live_class.title')}</div>
                                <div className={styles.course_sub_heading}>{this.props.translate('courses.live_class.sub_title')}</div>
                            </div>
                        </div>
                        <div className='row m-0' style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.5em', minHeight: '200px' }}>
                            {this.props.live_class_course_cards_data.map((data, index) => {
                                return (
                                    <div className='col-5 col-sm-4 col-md-3 p-0 d-flex align-items-stretch' key={data[0]}>
                                        <Card className={styles.custom_live_class_card} onClick={() => { this.setState({ live_class_course_data: data }) }}>
                                            <Card.Body className='d-flex flex-column align-items-center' style={{ padding: '1em 0.8em' }}>
                                                <div className='position-relative text-center' style={{ height: '4em', width: '100%' }}>
                                                    <CardImages image_src={`${BASE_URL}${data[4]}`} />
                                                </div>
                                                <div className='d-flex align-items-center justify-content-center' style={{ minHeight: '40px', margin: '12px 3px 0' }}>
                                                    <div className={styles.course_name} style={overflow_multiline_text_style}>{data[1]}</div>
                                                </div>
                                                <div className='w-100 d-flex justify-content-center' style={{ margin: '2px 0 4px 0' }}>
                                                    <div className={`${styles.total_videos} d-flex align-items-center justify-content-center `} style={{ padding: '3px', marginInlineEnd: '3px' }}>
                                                        <img src={CountIcon} width={12} height={10} loading='lazy' alt="icon" />
                                                        <span className={styles.total_videos_count}>{data[12]}</span>
                                                        <span className={styles.class_heading}>{data[12] > 1 ? this.props.translate('courses.live_class.classes') : this.props.translate('courses.live_class.class')}</span>
                                                    </div>
                                                    <div className={`${styles.live_class_language} d-flex align-items-center justify-content-center ml-2`}>
                                                        {this.props.language_json[parseInt(data[3])].lang_code}
                                                    </div>
                                                </div>
                                                <div className={styles.view_course_btn}>{this.props.translate('courses.common_btn_txt.view_course')}</div>
                                            </Card.Body>
                                        </Card>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    : null
                }
                {this.state.live_class_course_data !== null
                    ? <LiveClassCourseDetails translate={this.props.translate} app_language={this.props.app_language} course_data={this.state.live_class_course_data} language_json={this.props.language_json} currency={this.props.currency} paymentSuccessCallback={this.props.paymentSuccessCallback} username={this.props.username} hideCourseDetailsScreen={() => this.setState({ live_class_course_data: null })}/>
                    : null
                }
            </>
        )
    }
}