import { Component } from 'react';
import styles from './Coi.module.css';
import $ from 'jquery';
import { Card } from 'react-bootstrap';

export class Coi extends Component {
  constructor(props) {
    super(props)

    this.state = {
      myprofile_data: [],
      data_is_loaded: false,
    }
  }

  componentDidMount() {
    $.ajax({
      url: "http://testseries.edugorilla.com/api/v2/userprofile?action=myaccount",
      xhrFields: { withCredentials: true },
      success: (resp) => {
        this.setState({
          myprofile_data: resp.result.data.coi,
          data_is_loaded: true
        })
      }
    })
  }

  render() {
    return (
      <div className="row">
        <div className="col-12">
          {this.state.myprofile_data.map((data) => {
            return (
              <Card className={styles.coi_data_cards}>
                <Card.Body>
                  <div className="row">
                    <div className={`col-2 ${styles.coi_data_cards_img_container}`}>
                      <img className="coi_data_cards_img text-center" loading='lazy' src={`http://testseries.edugorilla.com${data[3]}`} alt='img'></img>
                    </div>
                    <div className={`col-10 ${styles.coi_data_cards_examname_container}`}>
                      <div className={styles.coi_data_cards_examname}>{data[1]}</div>
                    </div>
                  </div>
                </Card.Body>
              </Card>
            );
          })}
        </div>
      </div>
    )
  }
}


export default Coi










