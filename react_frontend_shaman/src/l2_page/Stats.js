import { Component } from 'react';
import styles from './Stats.module.css';
import { getCourseOrExamKeyword, importAllImages } from '../Constant';

const images = importAllImages(require.context('./l2_assets', false, /\.(gif|jpe?g|svg|png|webp)$/));

export default class Stats extends Component {

    convertToNumberSystem(number) {
		if (this.props.currency !== '₹') {
			// Convert count into international number system format
			if (number > 1000000000) {
				number = Math.floor(number/1000000000);
				number = `${number} Billion+`;
			}
			else if (number > 1000000) {
				number = Math.floor(number/1000000);
				number = `${number} Million+`;
			}
			else if (number) {
				number = number.toLocaleString('en-US');
			}
		} else {
			// Convert count into indian number system format
			if (number > 10000000) {
				number = Math.floor(number/10000000);
				number = `${number} Crore+`;
			}
			else if (number > 100000) {
				number = Math.floor(number/100000);
				number = `${number} Lakh+`;
			}
			else if (number) {
				number = number.toLocaleString('en-IN');
			}
		}
		return number;
	}

    render() {
        return (
            <div className="row" style={{ padding: '20px 10px', marginBottom: '1em', overflowX: 'auto', flexWrap: 'nowrap', minHeight: '144px', background: 'linear-gradient(180deg, #FEEBE7 0%, #FFF 100%)' }}>
                {this.props.app_features_data.ft_allow_live_classes && this.props.app_features_data.ft_allow_live_classes > 0
                    ? <div className={`col-4 col-md-3 col-sm-3 text-center ${styles.stats_container}`}>
                        <div className={styles.stats_card}>
                            <img className={styles.stats_img} src={images['total_live_class.webp']} width={60} height={60} loading='lazy' alt="stats_img" />
                            <div className={styles.count} style={{ color: 'rgb(156, 42, 97)' }}>{this.convertToNumberSystem(this.props.app_features_data.ft_allow_live_classes)}</div>
                            <div className={styles.icons_name}>{this.props.translate('courses.stats.live')}</div>
                        </div>
                    </div>
                    : null
                }
                {this.props.app_features_data.ft_allow_video_course && this.props.app_features_data.video_course_ids.length > 0
                    ? <div className={`col-4 col-md-3 col-sm-3 text-center ${styles.stats_container}`}>
                        <div className={styles.stats_card}>
                            <img className={styles.stats_img} src={images['total_vdo.webp']} width={60} height={60} loading='lazy' alt="stats_img" />
                            <div className={styles.count} style={{ color: 'rgb(12, 132, 24)' }} >{this.convertToNumberSystem(this.props.app_features_data.video_course_ids.length)}</div>
                            <div className={styles.icons_name}>{this.props.translate('courses.stats.video')}</div>
                        </div>
                    </div>
                    : null
                }
                {this.props.app_features_data.ft_allow_e_library && this.props.app_features_data.ft_allow_e_library > 0
                    ? <div className={`col-4 col-md-3 col-sm-3 text-center ${styles.stats_container}`}>
                        <div className={styles.stats_card}>
                            <img className={styles.stats_img} src={images['total_ebook.webp']} width={60} height={60} loading='lazy' alt="stats_img" />
                            <div className={styles.count} style={{ color: 'rgb(3, 141, 133)' }}>{this.convertToNumberSystem(this.props.app_features_data.ft_allow_e_library)}</div>
                            <div className={styles.icons_name}>{this.props.translate('courses.stats.elib')}</div>
                        </div>
                    </div>
                    : null
                }
                {this.props.app_features_data.ft_show_quizes && this.props.l2_details_ds && this.props.l2_details_ds.quizes.length > 0
                    ? <div className={`col-4 col-md-3 col-sm-3 text-center ${styles.stats_container}`}>
                        <div className={styles.stats_card}>
                            <img className={styles.stats_img} src={images['total_exam.webp']} width={60} height={60} loading='lazy' alt="stats_img" />
                            <div className={styles.count} style={{ color: 'rgb(130, 17, 219)' }}>{this.convertToNumberSystem(this.props.l2_details_ds.quizes.length)}</div>
                            <div className={styles.icons_name}>{this.props.translate('courses.stats.quiz')}</div>
                        </div>
                    </div>
                    : null
                }
                {this.props.app_features_data.tests_available && this.props.l2_details_ds && this.props.l2_details_ds.tests_available > 0
                    ? <div className={`col-4 col-md-3 col-sm-3 text-center ${styles.stats_container}`}>
                        <div className={styles.stats_card}>
                            <img className={styles.stats_img} src={images['total_test.webp']} width={60} height={60} loading='lazy' alt="stats_img" />
                            <div className={styles.count} style={{ color: 'rgb(153, 129, 0)' }}>{this.convertToNumberSystem(this.props.l2_details_ds.tests_available)}</div>
                            <div className={styles.icons_name} >{getCourseOrExamKeyword(false, true) === 'Courses' ? this.props.translate('courses.course_or_exam_keyword.Courses') : this.props.translate('courses.stats.tests')} {this.props.translate('courses.stats.available')}</div>
                        </div>
                    </div>
                    : null
                }
                {this.props.app_features_data.tests_available && this.props.l2_details_ds && this.props.l2_details_ds.students > 0
                    ? <div className={`col-4 col-md-3 col-sm-3 text-center ${styles.stats_container}`}>
                        <div className={styles.stats_card}>
                            <img className={styles.stats_img} src={images['total_user.webp']} width={60} height={60} loading='lazy' alt="stats_img" />
                            <div className={styles.count} style={{ color: 'rgb(207, 37, 0)' }}>{this.convertToNumberSystem(this.props.l2_details_ds.students)}</div>
                            <div className={styles.icons_name} >{this.props.translate('courses.stats.student')}</div>
                        </div>
                    </div>
                    : null
                }
            </div>
        )
    }
}