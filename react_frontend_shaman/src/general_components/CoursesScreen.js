import { Component } from 'react'
import { BASE_URL, formatDate, overflow_multiline_text_style } from '../Constant';
import { Card } from 'react-bootstrap';
import styles from './CoursesScreen.module.css';
import arrow from '../assests/video_arrow.svg';
import CardImages from './CardImage';
import Search from './Search/Search';

export default class CoursesScreen extends Component {

    constructor(props){
        super(props);

        this.state = {
            // As the search parameter is empty and it should have all the data that need to be listed, it is initialised with the initial data that need to be rendered. This search_filter_data variable will have filtered data from Search component
            search_filter_data: this.props.courses_data
        }
    }

    render() {
        return (
            <>
                <div className='row' style={{ margin: '0 0.1em', height: this.state.search_filter_data?.length === 0 ? '65%' : '' }} >
                    {this.props.courses_data.length > 1 
                        ? <Search data_to_be_filtered={this.props.courses_data} setFilteredData={(data) => this.setState({ search_filter_data: data })} is_folder_screen={false} search_placeholder={this.props.translate('courses.search_placeholder.course')}/>
                        : null
                    }
                    {this.state.search_filter_data?.map((data) => {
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
                                                        {data[3]} {data[3] > 1 ? this.props.course_feature + (this.props.app_language === 'en' ? 's' : '') : this.props.course_feature}&nbsp;
                                                        {data[4] !== undefined && data[4] !== null && [this.props.translate('courses.video_course.video')].includes(this.props.course_feature)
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