import { Component, createRef } from 'react';
import styles from './DailyNewsAndCurrentAffairs.module.css'
import { error_dialog_button, importAllImages } from '../Constant';
import { Modal } from 'react-bootstrap';
import CurrentAffairs from './current_affairs/CurrentAffairs';
import DailyNews from './daily_news/DailyNews';

const images = importAllImages(require.context('./l2_assets/da_ca_assets', false, /\.(gif|jpe?g|svg|webp)$/));

export class DailyNewsAndCurrentAffairs extends Component {
    constructor(props) {
        super(props)
        this.ref_current_affair = createRef();
        this.daily_news_ref = createRef();
        this.state = {
            dn_ca_error_dialog_msg: null,
            dn_data: []
        };
    }

    showDailyNewsCurrentAffairsErrorDialog(feature_name) {
        // To show the message dialog if no daily news or current affairs available
        this.setState({ dn_ca_error_dialog_msg: feature_name });
    }

    async openDailyNewsPage() {
        await this.props.concatDailyNewsPageData(1, (data) => {
            this.setState({
                dn_data: this.state.dn_data.concat(data)
            }, () => {
                if (this.state.dn_data.length === 0) {
                    this.showDailyNewsCurrentAffairsErrorDialog('daily news');
                    return;
                }
                this.daily_news_ref.current.toggleDailyNewsModal();
            });
        });
    }

    openCaListPage() {
        if (this.props.ca_list_data.length === 0) {
            this.showDailyNewsCurrentAffairsErrorDialog('current affairs');
            return;
        }
        this.ref_current_affair.current.toggleCurrentAffairListModal();
    }

    getImage(lang_code, image_idx) {
        // Return the image based on language
        const images_dict = {
            "en": [images['daily_news.webp'], images['current_affairs.webp']],
            "ar": [images['arabic_daily_news.webp'], images['arabic_current_affairs.webp']],
            "hi": [images['hindi_daily_news.webp'], images['hindi_current_affairs.webp']],
            "es": [images['esp_daily_news.webp'], images['esp_current_affairs.webp']]
        }
        return images_dict[lang_code][image_idx];
    }

    render() {
        return (
            <>
                <div className={styles.dn_ca_heading}> {this.props.translate('courses.dn_ca.title')} </div>
                <div className={`row flex-nowrap overflow-auto ${styles.daily_news_current_affairs_container}`} style={{ minHeight: '100px'}}>
                    <div className="col-11 col-md-6 col-sm-6 text-center">
                        <div onClick={() => this.openDailyNewsPage()}>
                            <img className={styles.image} src={this.getImage(this.props.app_language, 0)} width="100%" height="100%" loading='lazy' alt="daily_news" ></img>
                        </div>
                    </div>
                    <div className="col-11 col-md-6 col-sm-6 text-center" onClick={() => this.openCaListPage()} >
                        <div>
                            <img className={styles.image} width="100%" height="100%" src={this.getImage(this.props.app_language, 1)} loading='lazy' alt="current_affairs"></img>
                        </div>
                    </div>
                </div>
                <CurrentAffairs translate={this.props.translate} ref={this.ref_current_affair} ca_list_data={this.props.ca_list_data} concatNewCurrentAffairPageData={this.props.concatNewCurrentAffairPageData} hide_ca_mini_list={true} />
                <DailyNews translate={this.props.translate} ref={this.daily_news_ref} dn_data={this.state.dn_data} concatDailyNewsPageData={(page_no) => { this.props.concatDailyNewsPageData(page_no) }} hide_ca_mini_list={true} />
                <Modal show={this.state.dn_ca_error_dialog_msg !== null} centered={true}>
                    <Modal.Body style={{ textAlign: 'center' }}>No {this.state.dn_ca_error_dialog_msg} are available currently. Please check back later.</Modal.Body>
                    <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                        <button style={error_dialog_button} onClick={() => { this.setState({ dn_ca_error_dialog_msg: null }) }}>OK</button>
                    </Modal.Footer>
                </Modal>
            </>
        )
    }
}

export default DailyNewsAndCurrentAffairs